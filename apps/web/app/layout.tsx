import "./style.css";
import { Github, Linkedin } from "lucide-react";
export const metadata = { title: "Ajaia Docs — Team workspace" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <footer className="credits">
          <span>Built by Omar Abbas</span>
          <a
            href="https://github.com/omarabbas32"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Omar Abbas on GitHub"
            title="GitHub"
          >
            <Github aria-hidden="true" />
          </a>
          <a
            href="https://www.linkedin.com/in/omar-abbas-499ab244b"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Omar Abbas on LinkedIn"
            title="LinkedIn"
          >
            <Linkedin aria-hidden="true" />
          </a>
        </footer>
      </body>
    </html>
  );
}
