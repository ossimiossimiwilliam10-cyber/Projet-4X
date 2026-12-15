import type { FeedMessage } from '../app/session';

export interface EventFeedProps {
  messages: readonly FeedMessage[];
}

export default function EventFeed({ messages }: EventFeedProps) {
  if (messages.length === 0) return null;

  return (
    <section className="event-feed" aria-label="Journal des événements" aria-live="polite">
      <ul className="event-list">
        {messages.map((msg) => (
          <li key={msg.id} className={`event-item tone-${msg.tone}`}>
            {msg.text}
          </li>
        ))}
      </ul>
    </section>
  );
}
