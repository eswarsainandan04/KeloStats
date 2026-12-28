import React from "react";

interface LogoProps {
  className?: string;
}

export default function Logo({ className = "h-8 w-auto" }: LogoProps) {
  return (
    <img
      src="/kelostats-logo.jpg"
      alt="KeloStats"
      className={`${className} object-contain mix-blend-multiply`}
    />
  );
}
