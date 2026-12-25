import { LoaderCircle } from "lucide-react";

export function Spinner({ label }: { label: string }) {
  return <LoaderCircle className="spinner" role="status" aria-label={label} />;
}

function Lines() {
  return [65, 92, 77, 85, 53].map((width) => (
    <div key={width} className="placeholder" style={{ width: width + "%" }} />
  ));
}

export function LoadingScreen({ editor }: { editor: boolean }) {
  return (
    <div
      role="status"
      aria-label={editor ? "Opening document" : "Loading workspace"}
    >
      {editor ? (
        <div className="editor skeleton" aria-hidden="true">
          <header>
            <div className="placeholder" />
          </header>
          <div className="toolbar">
            <div className="placeholder" />
          </div>
          <article>
            <Lines />
          </article>
        </div>
      ) : (
        <div className="workspace skeleton" aria-hidden="true">
          <aside>
            <Lines />
          </aside>
          <div className="dashboard">
            <header>
              <div className="placeholder" />
            </header>
            <div className="cards">
              <div className="placeholder" />
              <div className="placeholder" />
            </div>
            {[65, 42, 54, 37].map((width) => (
              <div className="row" key={width}>
                <span className="placeholder" style={{ width: width + "%" }} />
                <span className="placeholder" style={{ width: "45%" }} />
                <span className="placeholder" style={{ width: "70%" }} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
