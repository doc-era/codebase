import type { SVGAttributes } from "react";

export const LogoIcon = (props: SVGAttributes<SVGElement>) => {
  return (
    <svg
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      width="199"
      height="199"
      viewBox="0 0 199 199"
      fill="none"
      {...props}
    >
      <path d="M100 0L199 100L100 199L0 100Z" fill="currentColor" />
    </svg>
  );
};
