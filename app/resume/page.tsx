import type { Metadata } from "next";
import ResumeBuilder from "@/components/ResumeBuilder";

export const metadata: Metadata = {
  title: "Free resume builder",
  description: "Upload your resume and get it back in a striking new design, free. Edit every field, pick a theme and download a PDF. No sign-up.",
  alternates: { canonical: "/resume" },
};

export default function ResumePage() {
  return (
    <section className="wrap">
      <div className="in">
        <div className="sec-h">
          <div>
            <h1>Free resume, redesigned</h1>
            <p>Upload or paste your current resume. We read your sections and set them in a design no template site uses. Everything stays in your browser.</p>
          </div>
        </div>
        <ResumeBuilder />
      </div>
    </section>
  );
}
