import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'outline' | 'ghost' | 'destructive';
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
  className?: string;
}

const Button: React.FC<ButtonProps> = ({
  variant = 'default',
  size = 'md',
  children,
  className = '',
  disabled,
  ...props
}) => {
  const getBaseStyles = () => {
    return {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: '8px',
      fontSize: '16px',
      fontWeight: '600',
      transition: 'all 0.2s ease',
      cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.6 : 1,
      border: 'none',
      textDecoration: 'none',
      fontFamily: 'inherit',
      outline: 'none',
      ...getSizeStyles(),
      ...getVariantStyles(),
    };
  };

  const getSizeStyles = () => {
    switch (size) {
      case 'sm':
        return {
          padding: '8px 16px',
          fontSize: '14px',
        };
      case 'lg':
        return {
          padding: '16px 32px',
          fontSize: '18px',
        };
      default: // md
        return {
          padding: '12px 24px',
          fontSize: '16px',
        };
    }
  };

  const getVariantStyles = () => {
    switch (variant) {
      case 'outline':
        return {
          background: 'transparent',
          color: '#667eea',
          border: '2px solid #667eea',
        };
      case 'ghost':
        return {
          background: 'transparent',
          color: '#667eea',
          border: 'none',
        };
      case 'destructive':
        return {
          background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
          color: 'white',
          border: 'none',
        };
      default: // default variant
        return {
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: 'white',
          border: 'none',
        };
    }
  };

  const getHoverStyles = () => {
    if (disabled) return {};
    
    switch (variant) {
      case 'outline':
        return {
          backgroundColor: '#667eea',
          color: 'white',
        };
      case 'ghost':
        return {
          backgroundColor: '#f0f4ff',
        };
      case 'destructive':
        return {
          opacity: 0.9,
        };
      default:
        return {
          opacity: 0.9,
        };
    }
  };

  return (
    <button
      style={getBaseStyles()}
      disabled={disabled}
      className={className}
      onMouseEnter={(e) => {
        if (!disabled) {
          const hoverStyles = getHoverStyles();
          Object.assign(e.currentTarget.style, hoverStyles);
        }
      }}
      onMouseLeave={(e) => {
        if (!disabled) {
          Object.assign(e.currentTarget.style, getVariantStyles());
        }
      }}
      onFocus={(e) => {
        e.currentTarget.style.boxShadow = '0 0 0 3px rgba(102, 126, 234, 0.2)';
      }}
      onBlur={(e) => {
        e.currentTarget.style.boxShadow = 'none';
      }}
      {...props}
    >
      {children}
    </button>
  );
};

export { Button };