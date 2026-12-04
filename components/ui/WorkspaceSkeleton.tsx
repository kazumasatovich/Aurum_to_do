export function WorkspaceSkeleton({ label }: { label: string }) {
  return <div role="status" className="workspace-skeleton">
    <span className="sr-only">{label}</span>
    {[0, 1, 2].map(row => <div key={row} aria-hidden="true"><i /><span /><span /></div>)}
  </div>;
}
