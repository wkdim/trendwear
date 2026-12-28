import { useId } from "react";

// A labelled input. Pass `as` for a select or textarea.
function Field({ label, hint, as: Control = "input", children, className = "", ...props }) {
  const id = useId();
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      <Control id={id} aria-describedby={hint ? `${id}-hint` : undefined} {...props}>
        {children}
      </Control>
      {hint && (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}

export default Field;
