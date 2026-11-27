import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Workspace } from "../web/workspace";
import "./globals.css";

export const metadata: Metadata = {
  title: "Parchi | Family health, on record",
  description: "Your family's health, on record.",
  icons: "/brand/mark.svg",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><Workspace>{children}</Workspace></body></html>;
}
