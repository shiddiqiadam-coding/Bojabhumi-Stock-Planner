import { Card } from './Card.jsx';
import { EmptyState } from './EmptyState.jsx';

export function FeatureSection({ title, children }) {
  return (
    <Card>
      <h2>{title}</h2>
      {children ?? <EmptyState title="Bagian ini sedang dibangun." />}
    </Card>
  );
}