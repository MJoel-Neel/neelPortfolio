import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";

/**
 * Rendu Markdown sûr : le HTML brut n'est pas interprété (aucun rehype-raw) et le résultat est en plus
 * passé dans rehype-sanitize. Les titres sont décalés d'un niveau : le h1 de la page reste unique.
 */
const heading = (Tag: "h2" | "h3" | "h4" | "h5" | "h6"): Components["h1"] => {
  const Comp: Components["h1"] = ({ children }) => <Tag>{children}</Tag>;
  return Comp;
};

const components: Components = {
  h1: heading("h2"),
  h2: heading("h3"),
  h3: heading("h4"),
  h4: heading("h5"),
  h5: heading("h6"),
  h6: heading("h6"),
  a: ({ href, children }) => {
    const external = typeof href === "string" && /^https?:\/\//i.test(href);
    return (
      <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        {children}
        {external && <span className="sr-only"> (nouvel onglet)</span>}
      </a>
    );
  },
  // eslint-disable-next-line @next/next/no-img-element
  img: ({ src, alt }) => <img src={typeof src === "string" ? src : undefined} alt={alt ?? ""} loading="lazy" decoding="async" />,
};

export default function Markdown({ source, className = "prose-md" }: { source: string; className?: string }) {
  return (
    <div className={className}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]} components={components}>
        {source}
      </ReactMarkdown>
    </div>
  );
}
