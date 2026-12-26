import Image from "next/image";
import artwork from "./100web.png";

export function Brand({ dark = false, collapsed = false, organization }: {
  dark?: boolean;
  collapsed?: boolean;
  organization?: string;
}) {
  if (collapsed) {
    return <Image src="/icon.svg" alt="100Web" width={40} height={40} unoptimized />;
  }

  // Display the original marks from the supplied 1672 × 941 brand sheet.
  const [x, y, width, height] = dark ? [40, 565, 394, 92] : [95, 35, 1520, 432];
  return (
    <span className="block min-w-0">
      <span
        className={`relative block max-w-full overflow-hidden ${dark ? "w-28 contrast-150 mix-blend-screen" : "w-52 mix-blend-multiply"}`}
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        <Image
          src={artwork}
          alt="100Web"
          unoptimized
          loading="eager"
          className="absolute max-w-none"
          style={{ width: `${100 * artwork.width / width}%`, height: "auto", left: `${-100 * x / width}%`, top: `${-100 * y / height}%` }}
        />
      </span>
      {organization && <span className="mt-1 block max-w-28 truncate text-xs text-blue-100">{organization}</span>}
    </span>
  );
}
