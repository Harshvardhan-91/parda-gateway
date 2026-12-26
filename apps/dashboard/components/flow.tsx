import type { Segment } from "@/lib/demo";

/** Pieces of a message, or a short note while there is no message to show. */
type Content = Segment[] | string;

type FlowProps = {
  typed: Content;
  received: Content;
  replied: Content;
  restored: Content;
  /** Plays the short entrance when a reply comes in. */
  arrived?: boolean;
};

/** Your side on the left, Gemini's side on the right. Real values stay on the left. */
export function Flow({ typed, received, replied, restored, arrived = false }: FlowProps) {
  return (
    <section className={arrived ? "flow arrived" : "flow"} aria-label="What happens to the message">
      <h2 className="side side-you">Your side</h2>
      <h2 className="side side-ai">Gemini&apos;s side</h2>
      <Step number={1} title="You type" className="typed" content={typed} />
      <Step number={2} title="Gemini receives" className="ai received" content={received} />
      <Step number={3} title="Gemini replies" className="ai replied" content={replied} />
      <Step number={4} title="You see" className="restored" content={restored} />
    </section>
  );
}

type StepProps = { number: number; title: string; className: string; content: Content };

function Step({ number, title, className, content }: StepProps) {
  return (
    <article className={`step ${className}`}>
      <h3>
        <span>{number}</span> {title}
      </h3>
      <p>
        {typeof content === "string" ? (
          <span className="waiting">{content}</span>
        ) : (
          content.map(({ text, type }, index) => (type ? <mark key={index}>{text}</mark> : text))
        )}
      </p>
    </article>
  );
}
