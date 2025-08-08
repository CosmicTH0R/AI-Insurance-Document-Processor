import React, { useRef, useState } from "react";
import {
  Upload,
  FileText,
  Search,
  Brain,
  CheckCircle,
  XCircle,
  AlertCircle,
  Download,
} from "lucide-react";
import Papa from "papaparse";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

// Types
type DocumentItem = { name: string; content: string };

type ParsedQuery = {
  age: number | null;
  gender: string | null;
  procedure: string | null;
  location: string | null;
  policyDuration: { value: number; unit: string } | null;
  rawQuery: string;
};

const LLMDocumentProcessor: React.FC = () => {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [query, setQuery] = useState<string>("");
  const [processing, setProcessing] = useState<boolean>(false);
  const [results, setResults] = useState<any>(null);
  const [documentContent, setDocumentContent] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sample insurance policy rules for demonstration
  const samplePolicyRules = `
COMPREHENSIVE HEALTH INSURANCE POLICY - TERMS AND CONDITIONS

Section 1: Coverage Details
1.1 Surgical Procedures: All medically necessary surgical procedures are covered after a waiting period of 2 years for pre-existing conditions.
1.2 Orthopedic Surgery: Knee, hip, and joint surgeries are covered with 80% reimbursement up to Rs. 5,00,000 per claim.
1.3 Emergency Treatment: Emergency treatments are covered from day 1 with 100% reimbursement up to Rs. 2,00,000.

Section 2: Waiting Periods
2.1 New Policies: 30-day waiting period for all treatments except emergencies.
2.2 Pre-existing Conditions: 2-year waiting period for conditions existing before policy inception.
2.3 Specific Procedures: Knee surgery requires 6-month waiting period unless emergency.

Section 3: Geographic Coverage
3.1 Network Hospitals: Treatment at network hospitals covered at 100% within policy limits.
3.2 Non-Network: Non-network hospitals covered at 70% reimbursement.
3.3 Location Restrictions: Full coverage available in Tier 1 cities (Mumbai, Delhi, Bangalore, Pune, Chennai).

Section 4: Age-Based Benefits
4.1 Age 18-45: Full coverage with 10% co-pay for non-network hospitals.
4.2 Age 46-60: Full coverage with 15% co-pay for non-network hospitals.
4.3 Age 60+: Coverage with 20% co-pay and mandatory health check-up.

Section 5: Exclusions
5.1 Cosmetic Surgery: Not covered unless medically necessary.
5.2 Dental Treatment: Covered only if due to accident.
5.3 Alternative Medicine: Ayurveda, Homeopathy covered up to Rs. 25,000 per year.
`;

  const parseQuery = (inputQuery: string): ParsedQuery => {
    const parsed: ParsedQuery = {
      age: null,
      gender: null,
      procedure: null,
      location: null,
      policyDuration: null,
      rawQuery: inputQuery,
    };

    // Extract age
    const ageMatch = inputQuery.match(/(\d+)[- ]?(year|yr|y|M|F|male|female)/i);
    if (ageMatch) {
      parsed.age = parseInt(ageMatch[1]);
    }

    // Extract gender
    const genderMatch = inputQuery.match(/(male|female|M|F|man|woman)/i);
    if (genderMatch) {
      const gender = genderMatch[1].toLowerCase();
      parsed.gender = gender.startsWith("m") ? "male" : gender.startsWith("f") ? "female" : null;
    }

    // Extract procedure
    const procedures = [
      "surgery",
      "knee",
      "hip",
      "heart",
      "brain",
      "liver",
      "kidney",
      "orthopedic",
    ];
    for (const proc of procedures) {
      if (inputQuery.toLowerCase().includes(proc)) {
        parsed.procedure = proc;
        break;
      }
    }

    // Extract location
    const locations = [
      "mumbai",
      "delhi",
      "bangalore",
      "pune",
      "chennai",
      "hyderabad",
      "kolkata",
    ];
    for (const loc of locations) {
      if (inputQuery.toLowerCase().includes(loc)) {
        parsed.location = loc;
        break;
      }
    }

    // Extract policy duration
    const durationMatch = inputQuery.match(/(\d+)[- ]?(month|year|day)/i);
    if (durationMatch) {
      const value = parseInt(durationMatch[1]);
      const unit = durationMatch[2].toLowerCase();
      parsed.policyDuration = { value, unit };
    }

    return parsed;
  };

  const semanticSearch = (parsedQuery: ParsedQuery, documentText: string) => {
    const relevantClauses: any[] = [];
    const lines = documentText.split("\n").filter((line) => line.trim());

    lines.forEach((line, index) => {
      let relevanceScore = 0;
      const lowerLine = line.toLowerCase();
      if (lowerLine.trim().length < 10) return;

      // Age relevance
      if (parsedQuery.age) {
        if (lowerLine.includes(`${parsedQuery.age}`)) {
          relevanceScore += 2;
        }
        if (parsedQuery.age >= 18 && parsedQuery.age <= 45 && lowerLine.includes("18-45")) {
          relevanceScore += 3;
        }
        if (parsedQuery.age >= 46 && parsedQuery.age <= 60 && lowerLine.includes("46-60")) {
          relevanceScore += 3;
        }
        if ((parsedQuery.age ?? 0) > 60 && lowerLine.includes("60+")) {
          relevanceScore += 3;
        }
      }

      // Procedure relevance
      if (parsedQuery.procedure) {
        if (lowerLine.includes(parsedQuery.procedure)) relevanceScore += 4;
        if (
          parsedQuery.procedure.includes("knee") &&
          (lowerLine.includes("orthopedic") || lowerLine.includes("joint"))
        )
          relevanceScore += 3;
        if (parsedQuery.procedure.includes("surgery") && lowerLine.includes("surgical"))
          relevanceScore += 4;
        if (
          lowerLine.includes("surgery") ||
          lowerLine.includes("surgical") ||
          lowerLine.includes("procedures")
        )
          relevanceScore += 2;
      }

      // Location relevance
      if (parsedQuery.location) {
        if (lowerLine.includes(parsedQuery.location)) relevanceScore += 3;
        if (
          lowerLine.includes("tier 1") ||
          lowerLine.includes("network") ||
          lowerLine.includes("geographic")
        )
          relevanceScore += 2;
      }

      // Policy duration relevance
      if (parsedQuery.policyDuration) {
        const { value, unit } = parsedQuery.policyDuration;
        if (unit === "month" && value <= 6) {
          if (
            lowerLine.includes("waiting period") ||
            lowerLine.includes("30-day") ||
            lowerLine.includes("6-month")
          ) {
            relevanceScore += 4;
          }
        }
        if (lowerLine.includes("waiting") || lowerLine.includes("period")) {
          relevanceScore += 2;
        }
      }

      // General terms
      if (lowerLine.includes("coverage") || lowerLine.includes("covered")) relevanceScore += 2;
      if (lowerLine.includes("reimbursement")) relevanceScore += 2;
      if (lowerLine.includes("exclusion") || lowerLine.includes("not covered")) relevanceScore += 3;
      if (lowerLine.includes("rs.") || lowerLine.includes("₹") || lowerLine.includes("lakh")) relevanceScore += 1;

      if (relevanceScore > 0) {
        relevantClauses.push({
          clause: line.trim(),
          section: lines[Math.max(0, index - 2)]?.trim() || "",
          relevanceScore,
          lineNumber: index + 1,
        });
      }
    });

    return relevantClauses.sort((a, b) => b.relevanceScore - a.relevanceScore);
  };

  const evaluateDecision = (parsedQuery: ParsedQuery, relevantClauses: any[]) => {
    let decision: "approved" | "rejected" | "conditional_approval" | "error" = "rejected";
    let amount = 0;
    let justification: any[] = [];
    let confidence = 0;

    const hasValidAge = parsedQuery.age !== null && parsedQuery.age >= 18;
    const hasSurgery = !!parsedQuery.procedure &&
      (parsedQuery.procedure.includes("knee") ||
        parsedQuery.procedure.includes("surgery") ||
        parsedQuery.procedure.includes("heart") ||
        parsedQuery.procedure.includes("orthopedic"));

    const hasLocation = !!parsedQuery.location;
    const hasPolicyDuration = !!parsedQuery.policyDuration;

    if (!hasValidAge) {
      decision = "rejected";
      confidence = 90;
      justification.push({
        type: "eligibility",
        clause: "Age requirement not met or not specified",
        impact: "Must be 18 years or older to be eligible for coverage",
      });
      return { decision, amount, confidence, justification, parsedQuery, relevantClauses: relevantClauses.slice(0, 5) };
    }

    const surgeryClause = relevantClauses.find((c) =>
      c.clause.toLowerCase().includes("surgical") ||
      c.clause.toLowerCase().includes("surgery") ||
      c.clause.toLowerCase().includes("orthopedic") ||
      c.clause.toLowerCase().includes("knee")
    );

    const locationClause = relevantClauses.find((c) =>
      c.clause.toLowerCase().includes("pune") ||
      c.clause.toLowerCase().includes("tier 1") ||
      c.clause.toLowerCase().includes("network hospitals") ||
      c.clause.toLowerCase().includes("geographic")
    );

    const ageClause = relevantClauses.find((c) =>
      (parsedQuery.age && parsedQuery.age >= 18 && parsedQuery.age <= 45 && c.clause.toLowerCase().includes("18-45")) ||
      (parsedQuery.age && parsedQuery.age >= 46 && parsedQuery.age <= 60 && c.clause.toLowerCase().includes("46-60")) ||
      (parsedQuery.age && parsedQuery.age > 60 && c.clause.toLowerCase().includes("60+"))
    );

    const waitingPeriodClause = relevantClauses.find((c) =>
      c.clause.toLowerCase().includes("waiting period") ||
      c.clause.toLowerCase().includes("30-day") ||
      c.clause.toLowerCase().includes("6-month")
    );

    const exclusionClause = relevantClauses.find((c) =>
      c.clause.toLowerCase().includes("cosmetic") &&
      (parsedQuery.rawQuery.toLowerCase().includes("cosmetic") ||
        parsedQuery.rawQuery.toLowerCase().includes("aesthetic"))
    );

    if (exclusionClause) {
      decision = "rejected";
      confidence = 95;
      justification = [
        {
          type: "exclusion",
          clause: exclusionClause.clause,
          impact: "Cosmetic procedures are explicitly excluded unless medically necessary",
        },
      ];
      return { decision, amount, confidence, justification, parsedQuery, relevantClauses: relevantClauses.slice(0, 5) };
    }

    let approvalFactors = 0;
    let coverageAmount = 0;

    if (surgeryClause && hasSurgery) {
      approvalFactors += 3;
      justification.push({
        type: "coverage",
        clause: surgeryClause.clause,
        impact: "Surgical procedure is covered under the policy",
      });

      if (surgeryClause.clause.includes("5,00,000")) {
        coverageAmount = 500000;
        if (surgeryClause.clause.includes("80%")) {
          amount = Math.floor(coverageAmount * 0.8);
        }
      } else if (surgeryClause.clause.includes("2,00,000")) {
        coverageAmount = 200000;
        amount = coverageAmount;
      }
    }

    if (locationClause && hasLocation) {
      approvalFactors += 2;
      justification.push({
        type: "location",
        clause: locationClause.clause,
        impact: "Treatment location is covered under the policy",
      });
    }

    if (ageClause) {
      approvalFactors += 2;
      justification.push({
        type: "age_group",
        clause: ageClause.clause,
        impact: `Age ${parsedQuery.age} falls under covered age group`,
      });

      if (parsedQuery.age && parsedQuery.age >= 46 && parsedQuery.age <= 60 && amount > 0) {
        const copayReduction = Math.floor(amount * 0.15);
        amount = amount - copayReduction;
        justification.push({
          type: "copay",
          clause: "Age-based co-pay applies",
          impact: `15% co-pay deducted (₹${copayReduction.toLocaleString()})`,
        });
      }
    }

    let hasWaitingPeriodIssue = false;
    if (waitingPeriodClause && hasPolicyDuration) {
      const { value, unit } = parsedQuery.policyDuration!;
      if (unit === "month" && value < 6 && hasSurgery) {
        hasWaitingPeriodIssue = true;
        justification.push({
          type: "waiting_period",
          clause: waitingPeriodClause.clause,
          impact: `Policy is only ${value} month(s) old, waiting period requirements may apply`,
        });
      }
    }

    if (approvalFactors >= 3 && !hasWaitingPeriodIssue) {
      decision = "approved";
      confidence = Math.min(90, 60 + approvalFactors * 10);
    } else if (approvalFactors >= 2 && hasWaitingPeriodIssue) {
      decision = "conditional_approval";
      confidence = 75;
      amount = 0;
    } else if (approvalFactors >= 2) {
      decision = "approved";
      confidence = Math.min(85, 50 + approvalFactors * 10);
    } else {
      decision = "rejected";
      confidence = 80;
      amount = 0;
      if (justification.length === 0) {
        justification.push({
          type: "insufficient_coverage",
          clause: "No applicable coverage found",
          impact: "The query does not match covered procedures or requirements",
        });
      }
    }

    return { decision, amount, confidence, justification, parsedQuery, relevantClauses: relevantClauses.slice(0, 5) };
  };

  const processQuery = async () => {
    if (!query.trim()) return;
    setProcessing(true);
    setResults(null);
    try {
      const textToProcess = documentContent || samplePolicyRules;
      const parsedQuery = parseQuery(query);
      const relevantClauses = semanticSearch(parsedQuery, textToProcess);
      const evaluation = evaluateDecision(parsedQuery, relevantClauses);
      await new Promise((resolve) => setTimeout(resolve, 1200));
      setResults(evaluation);
    } catch (error: any) {
      console.error("Processing error:", error);
      setResults({
        decision: "error",
        amount: 0,
        confidence: 0,
        justification: [
          { type: "error", clause: "Processing failed", impact: error?.message || "Unexpected error" },
        ],
        parsedQuery: {},
        relevantClauses: [],
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      let content = "";

      if (file.type === "text/plain") {
        content = await file.text();
      } else if (
        file.type ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      ) {
        const arrayBuffer = await file.arrayBuffer();
        try {
          // Prefer the browser build; fallback to default if needed
          const mammothLib: any =
            (await import("mammoth/mammoth.browser").catch(() => null)) ||
            (await import("mammoth"));
          const result = await mammothLib.extractRawText({ arrayBuffer });
          content = result.value as string;
        } catch (err) {
          console.error("Mammoth parsing failed", err);
          throw new Error("DOCX parsing not supported in this environment.");
        }
      } else if (file.type === "text/csv") {
        const text = await file.text();
        const parsed = Papa.parse(text, { header: true });
        content = (parsed.data as any[])
          .map((row) => Object.values(row).join(" "))
          .join("\n");
      }

      setDocumentContent(content);
      setDocuments((prev) => [...prev, { name: file.name, content }]);
    } catch (error) {
      console.error("File upload error:", error);
    }
  };

  const exportResults = () => {
    if (!results) return;
    const exportData = {
      timestamp: new Date().toISOString(),
      query,
      ...results,
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `llm-processing-result-${Date.now()}.json`;
    a.click();
  };

  const getDecisionIcon = (decision: string) => {
    switch (decision) {
      case "approved":
        return <CheckCircle className="w-5 h-5 text-success" />;
      case "rejected":
        return <XCircle className="w-5 h-5 text-destructive" />;
      case "conditional_approval":
        return <AlertCircle className="w-5 h-5 text-warning" />;
      default:
        return <AlertCircle className="w-5 h-5 text-muted-foreground" />;
    }
  };

  const getDecisionColor = (decision: string) => {
    switch (decision) {
      case "approved":
        return "bg-success/10 border-success";
      case "rejected":
        return "bg-destructive/10 border-destructive";
      case "conditional_approval":
        return "bg-warning/10 border-warning";
      default:
        return "bg-accent/10 border-accent";
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="text-center mb-6">
        <h2 className="text-3xl md:text-4xl font-bold tracking-tight">AI Insurance Document Processor</h2>
        <p className="text-muted-foreground mt-2">
          Process natural language queries against unstructured documents to evaluate policy coverage
        </p>
      </div>

      {/* Document Upload */}
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base md:text-lg">
            <FileText className="w-5 h-5 text-primary" /> Document Upload
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".txt,.docx,.csv"
              className="sr-only"
            />
            <Button onClick={() => fileInputRef.current?.click()} size="sm">
              <Upload className="w-4 h-4 mr-2" /> Upload Document
            </Button>
            <span className="text-sm text-muted-foreground">
              Supports: .txt, .docx, .csv files
            </span>
          </div>

          {documents.length > 0 && (
            <div>
              <p className="text-sm font-medium mb-2">Uploaded Documents:</p>
              <div className="flex flex-wrap gap-2">
                {documents.map((doc, index) => (
                  <Badge key={index} variant="secondary" className="font-normal">
                    {doc.name}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {!documentContent && (
            <div className="p-4 rounded-md border bg-accent/10 border-accent">
              <p className="text-sm">
                <strong className="font-semibold">Demo Mode:</strong> No document uploaded. Using sample insurance policy for demonstration.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Query Input */}
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base md:text-lg">
            <Search className="w-5 h-5 text-primary" /> Natural Language Query
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. 46-year-old male, knee surgery in Pune, 3-month-old insurance policy"
            rows={3}
          />
          <div className="flex flex-wrap gap-3">
            <Button onClick={processQuery} disabled={processing || !query.trim()}>
              <Brain className="w-4 h-4 mr-2" />
              {processing ? "Processing..." : "Process Query"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setQuery("46M, knee surgery, Pune, 3-month policy")}
            >
              Sample 1
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setQuery("35-year-old female, heart surgery in Mumbai, 2-year policy")}
            >
              Sample 2
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setQuery("60-year-old male, cosmetic surgery, Delhi, 5-year policy")}
            >
              Sample 3
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {processing && (
        <Card className="shadow-sm">
          <CardContent className="py-8 flex items-center justify-center gap-3">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
            <span className="text-muted-foreground">Processing query with AI...</span>
          </CardContent>
        </Card>
      )}

      {results && (
        <div className="space-y-6">
          {/* Decision Summary */}
          <div className={`rounded-lg border-2 p-6 ${getDecisionColor(results.decision)}`}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                {getDecisionIcon(results.decision)}
                <h2 className="text-xl font-semibold capitalize">
                  {String(results.decision).replace("_", " ")}
                </h2>
              </div>
              <div className="text-right">
                <div className="text-sm text-muted-foreground">Confidence</div>
                <div className="text-lg font-semibold">{results.confidence}%</div>
              </div>
            </div>

            {results.amount > 0 && (
              <div className="mb-1">
                <div className="text-sm text-muted-foreground">Approved Amount</div>
                <div className="text-2xl font-bold text-success">
                  ₹{results.amount.toLocaleString()}
                </div>
              </div>
            )}
          </div>

          {/* Parsed Query */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Query Analysis</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <div className="text-sm text-muted-foreground">Age</div>
                  <div className="font-medium">
                    {results.parsedQuery.age || "Not specified"}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Procedure</div>
                  <div className="font-medium capitalize">
                    {results.parsedQuery.procedure || "Not specified"}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Location</div>
                  <div className="font-medium capitalize">
                    {results.parsedQuery.location || "Not specified"}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Policy Duration</div>
                  <div className="font-medium">
                    {results.parsedQuery.policyDuration
                      ? `${results.parsedQuery.policyDuration.value} ${results.parsedQuery.policyDuration.unit}(s)`
                      : "Not specified"}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Justification */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Decision Justification</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {results.justification.map((item: any, index: number) => (
                  <div key={index} className="border-l-4 pl-4 border-primary/40">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="secondary" className="capitalize">
                        {String(item.type).replace("_", " ")}
                      </Badge>
                    </div>
                    <div className="text-sm font-medium mb-1">{item.impact}</div>
                    <div className="text-sm bg-accent/10 p-2 rounded">{item.clause}</div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Relevant Clauses */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg">Relevant Document Clauses</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {results.relevantClauses.map((clause: any, index: number) => (
                  <div key={index} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-muted-foreground">
                        Line {clause.lineNumber}
                      </span>
                      <Badge variant="secondary">Relevance: {clause.relevanceScore}</Badge>
                    </div>
                    <div className="text-sm">{clause.clause}</div>
                    {clause.section && (
                      <div className="text-xs text-muted-foreground mt-1">
                        Section: {clause.section}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Export Results */}
          <div className="flex justify-center">
            <Button onClick={exportResults}>
              <Download className="w-4 h-4 mr-2" /> Export Results as JSON
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default LLMDocumentProcessor;
