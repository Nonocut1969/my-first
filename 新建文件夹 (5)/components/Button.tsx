import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
}

export const Button: React.FC<ButtonProps> = ({ children, variant = 'primary', className = '', ...props }) => {
  const baseStyle = "px-6 py-3 font-bold border-2 text-lg uppercase transition-all duration-150 transform hover:scale-105 active:scale-95";
  
  const variants = {
    primary: "bg-blue-600 border-blue-300 text-white hover:bg-blue-500",
    secondary: "bg-gray-700 border-gray-400 text-gray-200 hover:bg-gray-600",
    danger: "bg-red-600 border-red-300 text-white hover:bg-red-500"
  };

  return (
    <button className={`${baseStyle} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
};