export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      {Icon && <Icon size={28} strokeWidth={1.6} />}
      <h4>{title}</h4>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}
