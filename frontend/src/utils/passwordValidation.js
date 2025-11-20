/**
 * Password validation utilities
 */

/**
 * Validate password strength
 * Requirements:
 * - Min 8 characters
 * - At least 1 uppercase letter
 * - At least 1 number
 * - At least 1 special character
 */
export const validatePassword = (password) => {
  const errors = [];
  
  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }
  
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  
  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }
  
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('Password must contain at least one special character');
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Calculate password strength
 * @param {string} password
 * @returns {string} 'Weak', 'Medium', or 'Strong'
 */
export const getPasswordStrength = (password) => {
  let strength = 0;
  
  if (password.length >= 8) strength++;
  if (password.length >= 12) strength++;
  if (/[A-Z]/.test(password)) strength++;
  if (/[a-z]/.test(password)) strength++;
  if (/[0-9]/.test(password)) strength++;
  if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) strength++;
  
  if (strength <= 2) return 'Weak';
  if (strength <= 4) return 'Medium';
  return 'Strong';
};

/**
 * Get password strength color
 * @param {string} strength
 * @returns {string} Color code
 */
export const getPasswordStrengthColor = (strength) => {
  switch (strength) {
    case 'Weak':
      return '#ff4d4f';
    case 'Medium':
      return '#faad14';
    case 'Strong':
      return '#52c41a';
    default:
      return '#d9d9d9';
  }
};
