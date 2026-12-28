function Spinner({ label = "Loading..." }) {
  return (
    <div className="spinner" role="status">
      {label}
    </div>
  );
}

export default Spinner;
