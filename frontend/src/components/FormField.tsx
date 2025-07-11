import React from 'react';

interface FormFieldProps {
  label: string;
  type?: string;
  name: string;
  value: string | number;
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
  placeholder?: string;
  required?: boolean;
  icon?: string;
  options?: { value: string; label: string }[];
  rows?: number;
  min?: string | number;
  max?: string | number;
  helpText?: string;
  isTextarea?: boolean;
}

export default function FormField({
  label,
  type = 'text',
  name,
  value,
  onChange,
  placeholder,
  required = false,
  icon,
  options,
  rows = 3,
  min,
  max,
  helpText,
  isTextarea = false
}: FormFieldProps) {
  const baseStyles = {
    width: '100%',
    maxWidth: '100%',
    boxSizing: 'border-box' as const,
    padding: icon ? '16px 20px 16px 50px' : '16px 20px',
    border: '2px solid #f1f5f9',
    borderRadius: '12px',
    fontSize: '16px',
    fontWeight: '500',
    transition: 'all 0.3s ease',
    outline: 'none',
    backgroundColor: '#fafbfc',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
    fontFamily: 'inherit'
  };

  const focusStyles = {
    borderColor: '#3b82f6',
    backgroundColor: 'white',
    boxShadow: '0 0 0 4px rgba(59, 130, 246, 0.1), 0 4px 16px rgba(0, 0, 0, 0.08)'
  };

  const blurStyles = {
    borderColor: '#f1f5f9',
    backgroundColor: '#fafbfc',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    Object.assign(e.target.style, focusStyles);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    Object.assign(e.target.style, blurStyles);
  };

  return (
    <div style={{ position: 'relative' }}>
      <label style={{
        fontSize: '14px',
        fontWeight: '600',
        color: '#1f2937',
        display: 'block',
        marginBottom: '10px',
        textTransform: 'uppercase',
        letterSpacing: '0.5px'
      }}>
        {label} {required && '*'}
      </label>
      
      <div style={{ position: 'relative' }}>
        {isTextarea ? (
          <textarea
            name={name}
            value={value}
            onChange={onChange}
            rows={rows}
            placeholder={placeholder}
            required={required}
            style={{
              ...baseStyles,
              resize: 'vertical',
              minHeight: rows ? `${rows * 24 + 32}px` : '120px'
            }}
            onFocus={handleFocus}
            onBlur={handleBlur}
          />
        ) : options ? (
          <select
            name={name}
            value={value}
            onChange={onChange}
            required={required}
            style={baseStyles}
            onFocus={handleFocus}
            onBlur={handleBlur}
          >
            <option value="">Select...</option>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ) : (
          <input
            type={type}
            name={name}
            value={value}
            onChange={onChange}
            placeholder={placeholder}
            required={required}
            min={min}
            max={max}
            style={baseStyles}
            onFocus={handleFocus}
            onBlur={handleBlur}
          />
        )}
        
        {icon && (
          <div style={{
            position: 'absolute',
            top: isTextarea ? '16px' : '50%',
            left: '16px',
            transform: isTextarea ? 'none' : 'translateY(-50%)',
            fontSize: '18px',
            opacity: 0.5
          }}>
            {icon}
          </div>
        )}
      </div>
      
      {helpText && (
        <div style={{ 
          fontSize: '13px', 
          color: '#6b7280', 
          marginTop: '8px',
          padding: '4px 0'
        }}>
          {helpText}
        </div>
      )}
    </div>
  );
}