"use client";

import type { ReactNode } from "react";
import { BoutonRetour } from "@/components/bouton-retour";

type Props = {
  title: string;
  subtitle?: string;
  backHref?: string;
  backParent?: string;
  right?: ReactNode;
};

export function EnTetePilote({ title, subtitle, backHref, backParent, right }: Props) {
  return (
    <header
      data-testid="en-tete-pilote"
      style={{
        height: 60,
        boxSizing: "border-box",
        padding: "8px 16px 4px",
        background: "#fff",
        borderBottom: "1px solid #d6dde6",
        display: "flex",
        flexDirection: "column",
        gap: 0,
        flex: "0 0 auto",
      }}
    >
      <div
        style={{
          height: 32,
          display: "flex",
          alignItems: "center",
          gap: 6,
          minWidth: 0,
        }}
      >
        {backHref ? <BoutonRetour href={backHref} parent={backParent} /> : null}
        <h1
          data-testid="en-tete-titre"
          style={{
            margin: 0,
            fontSize: 18,
            fontWeight: 700,
            lineHeight: "32px",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            minWidth: 0,
            flex: "1 1 auto",
            color: "#16202b",
          }}
        >
          {title}
        </h1>
        {right ? (
          <div
            style={{
              flexShrink: 0,
              height: 32,
              display: "flex",
              alignItems: "center",
            }}
          >
            {right}
          </div>
        ) : null}
      </div>
      <div
        data-testid="en-tete-sous-titre"
        style={{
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