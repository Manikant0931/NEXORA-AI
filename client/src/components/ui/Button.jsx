import React from 'react';

const variants = {
  primary: 'ui-button-primary',
  secondary: 'ui-button-secondary',
  nav: 'ui-button-nav',
  ghost: 'ui-button-ghost',
};

const Button = React.forwardRef(({ as: Element = 'button', variant = 'secondary', className = '', ...props }, ref) => {
  const resolveClassName = (...args) => {
    const additionalClassName = typeof className === 'function' ? className(...args) : className;
    return `ui-button ${variants[variant] || variants.secondary} ${additionalClassName}`.trim();
  };
  const resolvedClassName = typeof className === 'function'
    ? resolveClassName
    : resolveClassName();

  return <Element {...props} ref={ref} className={resolvedClassName} />;
});

Button.displayName = 'Button';

export default Button;
