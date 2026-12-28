import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";

export default function NotFound() {
  const [, setLocation] = useLocation();

  return (
    <div className="flex min-h-[70vh] w-full items-center justify-center px-4">
      <Card className="w-full max-w-md rounded-[22px] p-0">
        <CardContent className="p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-background text-muted-foreground">
            <AlertCircle className="h-5 w-5" strokeWidth={1.5} />
          </div>
          <p className="mt-5 font-mono text-xs text-muted-foreground">404</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
            Page not found
          </h1>
          <p className="mt-2 text-sm leading-6 text-secondary-foreground">
            This route does not exist or may have been moved.
          </p>
          <Button
            onClick={() => setLocation("/")}
            size="lg"
            className="mt-6 gap-2 rounded-full"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            Back to dashboard
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
