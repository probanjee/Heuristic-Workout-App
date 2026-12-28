import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";

interface FitnessDialogProps {
  title?: string;
  logo?: string;
  open?: boolean;
  onLogin: () => void;
  onOpenChange?: (open: boolean) => void;
  onClose?: () => void;
}

export function FitnessDialog({
  title,
  logo,
  open = false,
  onLogin,
  onOpenChange,
  onClose,
}: FitnessDialogProps) {
  const [internalOpen, setInternalOpen] = useState(open);

  useEffect(() => {
    if (!onOpenChange) {
      setInternalOpen(open);
    }
  }, [open, onOpenChange]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (onOpenChange) {
      onOpenChange(nextOpen);
    } else {
      setInternalOpen(nextOpen);
    }

    if (!nextOpen) {
      onClose?.();
    }
  };

  return (
    <Dialog
      open={onOpenChange ? open : internalOpen}
      onOpenChange={handleOpenChange}
    >
      <DialogContent className="w-[400px] gap-0 rounded-[22px] border border-border bg-card p-0 text-center">
        <div className="flex flex-col items-center gap-2 p-6 pt-10">
          {logo ? (
            <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-border bg-background">
              <img src={logo} alt="" className="h-9 w-9 rounded-md" />
            </div>
          ) : null}

          {title ? (
            <DialogTitle className="text-xl font-semibold text-foreground">
              {title}
            </DialogTitle>
          ) : null}
          <DialogDescription className="text-sm text-secondary-foreground">
            Sign in to continue
          </DialogDescription>
        </div>

        <DialogFooter className="p-6 pt-2">
          <Button onClick={onLogin} size="lg" className="w-full rounded-full">
            Sign in
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
