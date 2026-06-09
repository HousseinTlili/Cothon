import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "./alert-dialog";

interface ConfirmDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    cancelText?: string;
    confirmText?: string;
    onConfirm: () => void;
    destructive?: boolean;
}

export function ConfirmDialog({
    open,
    onOpenChange,
    title,
    description,
    cancelText = "Cancel",
    confirmText = "Continue",
    onConfirm,
    destructive = true
}: ConfirmDialogProps) {
    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent className="glass-strong border-c-border text-c-text rounded-cothon">
                <AlertDialogHeader>
                    <AlertDialogTitle className="text-display text-lg text-c-text">{title}</AlertDialogTitle>
                    <AlertDialogDescription className="text-sm text-c-muted font-sans">
                        {description}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel className="glass border-c-border text-c-muted hover:text-c-text transition-all rounded-[8px] px-4 py-2 bg-transparent hover:bg-c-surface">
                        {cancelText}
                    </AlertDialogCancel>
                    <AlertDialogAction
                        onClick={(e) => {
                            e.preventDefault();
                            onConfirm();
                            onOpenChange(false);
                        }}
                        className={
                            destructive
                                ? "bg-red-500/20 border border-red-500/40 text-red-300 hover:bg-red-500/30 transition-all rounded-[8px] px-4 py-2"
                                : "bg-c-accent/20 border border-c-accent/40 text-c-accent hover:bg-c-accent/30 transition-all rounded-[8px] px-4 py-2"
                        }
                    >
                        {confirmText}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
