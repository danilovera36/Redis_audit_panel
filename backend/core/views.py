import redis
import pickle
import json
from django.conf import settings
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.generics import ListAPIView

from .models import AuditLog
from .serializers import AuditLogSerializer
from .permissions import IsRoleAllowed


# Global connection pool to avoid reconnection overhead (700ms+) in each request
REDIS_CLIENTS_CACHE = {}

def get_redis_client(environment='qa', db=0, decode=None):
    """
    Returns a Redis client for the specified environment and selected DB.
    """
    if environment not in settings.REDIS_ENVIRONMENTS:
        raise ValueError(f"Environment '{environment}' not configured")
    
    conf = settings.REDIS_ENVIRONMENTS[environment]
    
    if decode is None:
        decode = conf.get('DECODE_RESPONSES', True)

    # Try to get from cache
    cache_key = f"{environment}_{db}_{decode}"
    if cache_key in REDIS_CLIENTS_CACHE:
        return REDIS_CLIENTS_CACHE[cache_key]

    # Base configuration
    redis_params = {
        'host': conf['HOST'],
        'port': conf['PORT'],
        'db': int(db),
        'decode_responses': decode,
    }
    
    # Agregar password si existe
    if conf.get('PASSWORD'):
        redis_params['password'] = conf['PASSWORD']
    
    # SSL: For AWS ElastiCache, it's sometimes necessary to skip strict validation for internal domains
    if conf.get('SSL', False):
        redis_params['ssl'] = True
        redis_params['ssl_cert_reqs'] = None 
    
    # Timeouts: Enforce 15s to prevent worker hangs if the host is unreachable
    redis_params['socket_connect_timeout'] = conf.get('SOCKET_CONNECT_TIMEOUT', 15)
    redis_params['socket_timeout'] = conf.get('SOCKET_TIMEOUT', 15)

    client = redis.Redis(**redis_params)
    REDIS_CLIENTS_CACHE[cache_key] = client
    return client


def log_action(user, action, key_pattern=None, key_exact=None, metadata=None, ip=None):
    AuditLog.objects.create(
        user=user,
        action=action,
        key_pattern=key_pattern,
        key_exact=key_exact,
        metadata=metadata or {},
        ip_address=ip,
    )


class RedisEnvironmentsView(APIView):
    """
    Lists available Redis environments.
    """
    permission_classes = [IsRoleAllowed]
    allowed_roles = ['admin', 'support_readonly', 'support_write']

    def get(self, request):
        environments = [
            {
                'id': env_id,
                'name': env_config['name'],
                'default_db': env_config['DB']
            }
            for env_id, env_config in settings.REDIS_ENVIRONMENTS.items()
        ]
        return Response({'environments': environments})


class ListKeysView(APIView):
    permission_classes = [IsRoleAllowed]
    allowed_roles = ['admin', 'support_readonly', 'support_write']

    def get(self, request):
        # Default pattern is more specific to save resources (avoids full * SCAN)
        pattern = request.query_params.get('pattern', '*:*')
        environment = request.query_params.get('environment', 'qa')
        db = request.query_params.get('db', 0)
        cursor = int(request.query_params.get('cursor', 0))
        # In high latency environments (0.7s RTT), it's better to request more keys at once
        # to reduce the number of round trips.
        requested_count = int(request.query_params.get('count', 10000))
        count = min(requested_count, 20000) 
        
        try:
            r = get_redis_client(environment, db=db)
            
            # Optimization: If pattern is *, we don't send MATCH for faster Redis processing
            if pattern == '*':
                new_cursor, keys = r.scan(cursor=cursor, count=count)
            else:
                new_cursor, keys = r.scan(cursor=cursor, match=pattern, count=count)
            
            # Only log if cursor is 0 to avoid flooding logs during pagination
            if cursor == 0:
                log_action(
                    user=request.user,
                    action='LIST_KEYS',
                    key_pattern=pattern,
                    metadata={
                        'environment': environment,
                        'db': db,
                        'scan_start': True
                    },
                    ip=request.META.get('REMOTE_ADDR'),
                )
            
            return Response({
                'keys': keys, 
                'cursor': new_cursor,
                'environment': environment,
                'db': db
            })
        except ValueError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        except redis.ConnectionError as e:
            return Response({
                'detail': f'Connection error to Redis ({environment}): {str(e)}'
            }, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except redis.TimeoutError as e:
            return Response({
                'detail': f'Connection timeout to Redis ({environment}). The server is not responding.'
            }, status=status.HTTP_504_GATEWAY_TIMEOUT)
        except Exception as e:
            return Response({
                'detail': f'Unexpected error: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)



class RedisStatsView(APIView):
    permission_classes = [IsRoleAllowed]
    allowed_roles = ['admin', 'support_readonly', 'support_write']

    def get(self, request):
        environment = request.query_params.get('environment', 'qa')
        db = request.query_params.get('db', 0)
        
        try:
            r = get_redis_client(environment, db=db)
            
            # Only request necessary sections to prevent INFO from hanging due to size or slow sections
            # sections: server, clients, memory, stats
            # info = r.info()  <-- This can sometimes hang in AWS
            
            info = {}
            try:
                # Try fetching sections separately for better resilience
                info.update(r.info('server'))
                info.update(r.info('clients'))
                info.update(r.info('memory'))
                info.update(r.info('stats'))
            except Exception as section_err:
                print(f"Partial error in info sections ({environment}): {str(section_err)}")
                # If sections fail, try default info as fallback
                if not info:
                    info = r.info()
            
            # Extract key metrics safely
            stats = {
                'used_memory_human': info.get('used_memory_human', 'N/A'),
                'connected_clients': info.get('connected_clients', 0),
                'uptime_days': info.get('uptime_in_days', 0),
                'keyspace_hits': info.get('keyspace_hits', 0),
                'keyspace_misses': info.get('keyspace_misses', 0),
                'redis_version': info.get('redis_version', 'Unknown'),
                'total_connections_received': info.get('total_connections_received', 0),
                'instantaneous_ops_per_sec': info.get('instantaneous_ops_per_sec', 0),
            }
            return Response(stats)
        except redis.TimeoutError:
             return Response({
                'detail': f'Timeout obtaining Redis stats ({environment}). The server did not respond in time.'
            }, status=status.HTTP_504_GATEWAY_TIMEOUT)
        except redis.ConnectionError as e:
            return Response({
                'detail': f'Connection error: {str(e)}'
            }, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except Exception as e:
            # Debug log
            print(f"Error in RedisStatsView ({environment}): {str(e)}")
            return Response({'detail': f'Error obtaining stats: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class KeyDetailView(APIView):
    permission_classes = [IsRoleAllowed]
    allowed_roles = ['admin', 'support_readonly', 'support_write']

    def get(self, request, key):
        environment = request.query_params.get('environment', 'qa')
        db = request.query_params.get('db', 0)
        
        try:
            r = get_redis_client(environment, db=db)
            
            # Verify type and size before fetching everything
            key_type = r.type(key)
            if not key_type:
                return Response({'detail': 'Key not found'}, status=404)
            
            value = None
            ttl = r.ttl(key)
            size = 0
            
            # Basic handling of strings and potential binaries (Pickle)
            if key_type == 'string':
                # Get raw bytes to detect format
                r_raw = get_redis_client(environment, db=db, decode=False)
                size = r_raw.strlen(key)
                
                if size > 10000: # 10KB
                    raw_value = r_raw.getrange(key, 0, 10000)
                    suffix = "... (TRUNCATED)"
                else:
                    raw_value = r_raw.get(key)
                    suffix = ""

                # Try to decode
                try:
                    # Case 1: Standard UTF-8
                    value = raw_value.decode('utf-8') + suffix
                except UnicodeDecodeError:
                    # Case 2: Potential Pickle
                    try:
                        obj = pickle.loads(raw_value)
                        try:
                            value = "[PICKLE OBJECT]\n" + json.dumps(obj, indent=2, default=str) + suffix
                        except:
                            value = "[PICKLE OBJECT]\n" + str(obj) + suffix
                    except:
                        # Case 3: Pure binary
                        value = f"[BINARY DATA]\nHex: {raw_value.hex()[:1000]}" + suffix
            else:
                # For other types, complex preview is not yet implemented
                value = f"<{key_type}> (Preview not yet available for complex types)"
            
            log_action(
                user=request.user,
                action='VIEW_KEY',
                key_exact=key,
                metadata={
                    'ttl': ttl,
                    'environment': environment,
                    'db': db,
                    'type': key_type,
                    'size': size
                },
                ip=request.META.get('REMOTE_ADDR'),
            )
            return Response({
                'key': key,
                'value': value,
                'type': key_type,
                'size': size,
                'ttl': ttl,
                'environment': environment,
                'db': db
            })
        except ValueError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        except redis.ConnectionError as e:
            return Response({
                'detail': f'Connection error to Redis ({environment}): {str(e)}'
            }, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except Exception as e:
            return Response({
                'detail': f'Unexpected error: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    def put(self, request, key):
        # Edit value (strings only for now)
        if request.user.role not in ['admin', 'support_write']:
            return Response({'detail': 'No permission to edit'}, status=status.HTTP_403_FORBIDDEN)

        environment = request.query_params.get('environment', 'qa')
        db = request.query_params.get('db', 0)
        new_value = request.data.get('value')
        
        if new_value is None:
             return Response({'detail': 'Value is required'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            r = get_redis_client(environment, db=db)
            key_type = r.type(key)
            
            if key_type != 'string' and key_type != 'none':
                return Response({'detail': f'Only string keys can be edited (currently {key_type})'}, status=400)
            
            # Save old value for auditing
            old_value = r.get(key)
            
            # Update
            r.set(key, new_value)
            
            # Improvement: TTL handling could be added here
            
            log_action(
                user=request.user,
                action='EDIT_KEY',
                key_exact=key,
                metadata={
                    'environment': environment,
                    'db': db,
                    'old_value_preview': (old_value[:100] if old_value else None),
                    'new_value_preview': new_value[:100]
                },
                ip=request.META.get('REMOTE_ADDR'),
            )
            
            return Response({'detail': 'Actualizado correctamente'})
            
        except Exception as e:
            return Response({'detail': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)



class KeyDeleteView(APIView):
    permission_classes = [IsRoleAllowed]
    allowed_roles = ['admin', 'support_write']

    def delete(self, request, key):
        environment = request.query_params.get('environment', 'qa')
        db = request.query_params.get('db', 0)
        
        try:
            r = get_redis_client(environment, db=db)
            old_value_preview = None
            
            # Try to get preview before delete (if string)
            try:
                if r.type(key) == 'string':
                    old_value = r.getrange(key, 0, 100)
                    old_value_preview = old_value if old_value else None
            except:
                pass

            deleted = r.delete(key)
            
            log_action(
                user=request.user,
                action='DELETE_KEY',
                key_exact=key,
                metadata={
                    'deleted': bool(deleted),
                    'old_value_preview': old_value_preview,
                    'environment': environment,
                    'db': db
                },
                ip=request.META.get('REMOTE_ADDR'),
            )
            return Response({'deleted': bool(deleted)})
        except ValueError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        except redis.ConnectionError as e:
            return Response({
                'detail': f'Connection error to Redis ({environment}): {str(e)}'
            }, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except Exception as e:
            return Response({
                'detail': f'Unexpected error: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class AuditLogListView(ListAPIView):
    queryset = AuditLog.objects.select_related('user').all()[:200]
    serializer_class = AuditLogSerializer
    permission_classes = [IsRoleAllowed]
    allowed_roles = ['admin']
