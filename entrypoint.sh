#!/bin/bash

# Crear carpeta de datos si no existe
mkdir -p /app/data

# Migrar base de datos
python manage.py migrate

# Crear superusuario si no existe (admin / admin123)
# Puedes cambiar la contraseña aquí
echo "Configurando superusuario admin..."
python manage.py shell -c "from django.contrib.auth import get_user_model; User = get_user_model(); User.objects.filter(username='admin').exists() or User.objects.create_superuser('admin', 'admin@example.com', 'admin123')"

# Arrancar Gunicorn
echo "Iniciando Gunicorn..."
exec gunicorn redis_audit_panel.wsgi:application --bind 0.0.0.0:8000
