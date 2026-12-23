import { cn } from "cn";

const DOTS = [0, 1, 2, 3, 4];

function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <svg
      data-slot="spinner"
      role="status"
      aria-label="Loading"
      viewBox="0 0 100 100"
      fill="currentColor"
      className={cn("size-4", className)}
      {...props}
    >
      {DOTS.map((dot) => (
        <circle key={dot} cx="50" cy="10" r="7" opacity="0">
          <animateTransform
            attributeName="transform"
            type="rotate"
            values="180 50 50;300 50 50;420 50 50;540 50 50;660 50 50;780 50 50;900 50 50;900 50 50"
            keyTimes="0;0.08;0.28;0.36;0.44;0.64;0.72;1"
            dur="4s"
            begin={`${dot * 0.15}s`}
            repeatCount="indefinite"
          />
          <animate
            attributeName="opacity"
            values="1;0"
            keyTimes="0;0.72"
            calcMode="discrete"
            dur="4s"
            begin={`${dot * 0.15}s`}
            repeatCount="indefinite"
          />
        </circle>
      ))}
    </svg>
  );
}

export { Spinner };
