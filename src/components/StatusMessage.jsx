export default function StatusMessage({ type = 'info', message }) {
  if (!message) return null;

  return (
    <p className={`status-message status-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      {message}
    </p>
  );
}
