interface WorkflowStep {
  number: string;
  title: string;
  actor: string;
  description: string;
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    number: "01",
    title: "Structure Zones and Requirements",
    actor: "Admin",
    description:
      "Build your venue hierarchy (VENUE -> BUILDING -> FLOOR -> ROOM -> AREA) and attach required, important, or recommended checks.",
  },
  {
    number: "02",
    title: "Assign Field Volunteers",
    actor: "Admin -> Volunteer",
    description:
      "Route checks to registered volunteers in your organization. Volunteers open a mobile-first task queue on-site.",
  },
  {
    number: "03",
    title: "Verify and Track Issues",
    actor: "Volunteer -> Admin",
    description:
      "Volunteers submit PASS, PARTIAL, FAIL, or NOT_APPLICABLE. Every FAIL or PARTIAL automatically opens a severity-ranked issue.",
  },
  {
    number: "04",
    title: "Publish and Learn",
    actor: "Public -> AI Analytics",
    description:
      "Publish verified checklist completion to attendees, collect anonymous feedback, and categorize reviews back into the four pillars.",
  },
];

export function WorkflowSteps() {
  return (
    <section
      id="workflow"
      className="defer-section border-t border-[var(--border-default)] py-20 lg:py-24"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-3xl">
            One loop from setup to post-event review.
          </h2>
        </div>

        <ol className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((step) => (
            <li
              key={step.number}
              className="flex flex-col border-t-2 border-[var(--border-default)] pt-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-data text-sm font-semibold text-[var(--accent)]">
                  {step.number}
                </span>
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  {step.actor}
                </span>
              </div>
              <h3 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
