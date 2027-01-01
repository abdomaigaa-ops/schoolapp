"use client";

import type { ReactNode } from "react";
import { BoutonRetour } from "@/components/bouton-retour";

type Props = {
  title: string;
  subtitle?: string;
  backHref?: string;
  backParent?: string;
  right?: ReactNode;
  onBack?: () => void;
};

export function EnTetePilote({ title, subtitle, backHref, backParent, right, onBack }: Props) {
  return (
    <header
      data-testid="en-tete-pilote"
      style={{
        height: 60,
        boxSizing: "border-box",
        padding: "8px 16px 4px",
        background: "#fff",
        borderBottom: "1px solid var(--sep)",
        display: "grid",
        gridTemplateColumns: `${backHref ? "auto " : ""}minmax(0, 1fr) auto`,
        gridTemplateRows: "32px 16px",
        columnGap: 6,
        alignItems: "center",
        flex: "0 0 auto",
      }}
    >
      {backHref ? (
        <div
          style={{
            gridColumn: 1,
            gridRow: 1,
            display: "flex",
            alignItems: "center",
          }}
        >
          <BoutonRetour href={backHref} parent={backParent} onBack={onBack} />
        </div>
      ) : null}
      <h1
        data-testid="en-tete-titre"
        style={{
          gridColumn: backHref ? 2 : 1,
          gridRow: 1,
          margin: 0,
          fontSize: 18,
          fontWeight: 700,
          lineHeight: "32px",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          minWidth: 0,
          color: "#16202b",
        }}
      >
        {title}
      </h1>
      {right ? (
        <div
          data-testid="en-tete-actions"
          style={{
            gridColumn: backHref ? 3 : 2,
            gridRow: 1,
            justifySelf: "end",
            height: 32,
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
          }}
        >
          {right}
        </div>
      ) : null}
      <div
        data-testid="en-tete-sous-titre"
        style={{
          gridColumn: backHref ? 2 : 1,
          gridRow: 2,
          height: 16,
          fontSize: 13,
          color: "#5f7083",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          lineHeight: "16px",
          margin: 0,
        }}
      >
        {subtitle ?? ""}
      </div>
    </header>
  );
}
