import { DesktopPage } from "@/components/desktop/desktop-only";
import { StandupWindow } from "@/components/desktop/standup-window";

/** The standup board, in the desktop app's floating window (`desktop/src-tauri/src/standup.rs`). */
export default function StandupWindowPage() {
  return (
    <DesktopPage>
      <StandupWindow />
    </DesktopPage>
  );
}
