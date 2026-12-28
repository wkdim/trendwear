// A message inside the page, used in place of window.alert().
function Alert({ variant = "danger", children, onClose }) {
  if (!children) return null;

  return (
    <div className={`alert ${variant}`} role="alert">
      <span>{children}</span>
      {onClose && (
        <button type="button" onClick={onClose}>
          Close
        </button>
      )}
    </div>
  );
}

export default Alert;
