/**
 * Utilities for handling Redis keys
 */

export type TreeNode = {
  name: string;
  fullPath: string;
  children: Map<string, TreeNode>;
  isLeaf: boolean;
  key?: string; // Only in leaves, contains the full key
};

/**
 * Builds a tree from a flat list of keys
 * Supports : and / separators
 */
export function buildKeyTree(keys: string[]): TreeNode {
  const root: TreeNode = {
    name: '',
    fullPath: '',
    children: new Map(),
    isLeaf: false,
  };

  for (const key of keys) {
    // Detect separator: prefer : if it exists, otherwise use /
    const separator = key.includes(':') ? ':' : key.includes('/') ? '/' : null;

    if (!separator) {
      // Key without separator, add as direct leaf
      root.children.set(key, {
        name: key,
        fullPath: key,
        children: new Map(),
        isLeaf: true,
        key: key,
      });
      continue;
    }

    const parts = key.split(separator);
    let current = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const isLast = i === parts.length - 1;
      const fullPath = parts.slice(0, i + 1).join(separator);

      if (!current.children.has(part)) {
        current.children.set(part, {
          name: part,
          fullPath: fullPath,
          children: new Map(),
          isLeaf: isLast,
          key: isLast ? key : undefined,
        });
      }

      current = current.children.get(part)!;
    }
  }

  return root;
}

/**
 * Obfuscates a key based on user role
 * For support_readonly: shows structure but hides sensitive values
 * Similar to Redis Desktop Manager: keeps the structure but hides data
 * 
 * Special case: For account-cache keys, shows only the account number
 */
export function obfuscateKey(key: string, role: string): string {
  if (role === 'admin' || role === 'support_write') {
    return key; // No ofuscar para estos roles
  }

  // Special case: account-cache - extract only the account number
  // Patterns: 
  //   account-cache:BR:*:1709:* -> show: account-cache:BR:*:1709...
  //   account-cache:AR:*007013...* -> show: account-cache:AR:*:007013...
  //   account-cache:CO:*:46700...:* -> show: account-cache:CO:*:46700...
  const accountCacheMatch = key.match(/^account-cache:([A-Z]{2}):\*(?::([^*:]+))?(.*)$/);
  if (accountCacheMatch) {
    const [, country, accountNumber1, rest] = accountCacheMatch;
    // If there is a number after :*, use it; otherwise search in the rest
    let accountNumber = accountNumber1;
    if (!accountNumber && rest) {
      // Search for the account number in the rest (can be after * or at start)
      const numberMatch = rest.match(/(\d+)/);
      if (numberMatch) {
        accountNumber = numberMatch[1];
      }
    }

    if (accountNumber) {
      // Clean up the account number (remove ... if it already has them)
      const cleanNumber = accountNumber.replace(/\.\.\./g, '');
      // Show only current country and the account number
      return `account-cache:${country}:*:${cleanNumber}...`;
    }
  }

  // For support_readonly, obfuscate sensitive parts while maintaining structure
  const separator = key.includes(':') ? ':' : key.includes('/') ? '/' : null;

  if (!separator) {
    // Key without separator, obfuscate completely except first 2 chars
    if (key.length <= 4) {
      return '***';
    }
    return key.substring(0, 2) + '***' + key.substring(key.length - 2);
  }

  const parts = key.split(separator);

  // Si solo hay 2 partes, mantener la primera completa y ofuscar la segunda
  if (parts.length === 2) {
    const [prefix, suffix] = parts;
    if (suffix.length <= 4) {
      return `${prefix}:***`;
    }
    return `${prefix}:${suffix.substring(0, 2)}***${suffix.substring(suffix.length - 2)}`;
  }

  // For keys with multiple segments
  const obfuscated = parts.map((part, index) => {
    // Keep the first segment most visible (context)
    if (index === 0) {
      if (part.length <= 4) {
        return part;
      }
      return part.substring(0, Math.min(4, part.length)) + '***';
    }

    // Last segment: show something but obfuscate
    if (index === parts.length - 1) {
      if (part.length <= 3) {
        return '***';
      }
      return part.substring(0, 2) + '***' + part.substring(part.length - 1);
    }

    // Intermediate segments: obfuscate completely
    if (part.length <= 2) {
      return '***';
    }
    return part.substring(0, 1) + '***';
  });

  return obfuscated.join(separator);
}

/**
 * Converts the Map of children to a sorted array
 */
export function treeNodeToArray(node: TreeNode): TreeNode[] {
  return Array.from(node.children.values()).sort((a, b) => {
    // Leaves first, then nodes
    if (a.isLeaf !== b.isLeaf) {
      return a.isLeaf ? 1 : -1;
    }
    return a.name.localeCompare(b.name);
  });
}

/**
 * Obfuscates a Redis value based on user role
 * For support_readonly: shows only an indication that there is data
 */
export function obfuscateValue(value: string | null | undefined, role: string): string {
  if (role === 'admin' || role === 'support_write') {
    return value || '';
  }

  // For support_readonly, show only indication
  if (!value) {
    return '';
  }

  // If it is very short, show partially
  if (value.length <= 10) {
    return '***';
  }

  // Show first 3 and last 3 characters
  return value.substring(0, 3) + '...' + value.substring(value.length - 3);
}
