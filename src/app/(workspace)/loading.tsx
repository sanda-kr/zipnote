export default function Loading() {
  return (
    <main
      id="main-content"
      className="main-content"
      aria-busy="true"
      aria-label="집노트를 불러오고 있어요"
    >
      <div
        className="skeleton"
        style={{ height: 38, width: 190, marginBottom: 25 }}
      />
      <div className="skeleton" style={{ height: 150, marginBottom: 25 }} />
      <div className="skeleton" style={{ height: 350 }} />
    </main>
  );
}
