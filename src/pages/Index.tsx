import { Link } from "react-router-dom";
import LLMDocumentProcessor from "@/components/LLMDocumentProcessor";

const Index = () => {
  return (
    <main className="min-h-screen bg-background">
      <header className="container py-12 md:py-16">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
            AI Insurance Document Processor
          </h1>
          <p className="mt-3 text-lg text-muted-foreground">
            Upload TXT, DOCX, or CSV policies and ask natural-language questions to get coverage decisions with justifications.
          </p>
          <p className="mt-2 text-sm">
            Need access? <Link to="/auth" className="underline">Login or sign up</Link>.
          </p>
        </div>
      </header>
      <section className="container pb-16">
        <LLMDocumentProcessor />
      </section>
    </main>
  );
};

export default Index;
