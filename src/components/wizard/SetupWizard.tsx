import { useWizardStore } from "@/stores/wizardStore";
import { Step1Profile } from "./Step1Profile";
import { Step2FilingType } from "./Step2FilingType";
import { Step3Income } from "./Step3Income";
import { Step4Accounts } from "./Step4Accounts";
import { Step5Categories } from "./Step5Categories";
import { Step6Done } from "./Step6Done";

export function SetupWizard() {
  const step = useWizardStore((s) => s.step);

  switch (step) {
    case 1:
      return <Step1Profile />;
    case 2:
      return <Step2FilingType />;
    case 3:
      return <Step3Income />;
    case 4:
      return <Step4Accounts />;
    case 5:
      return <Step5Categories />;
    case 6:
      return <Step6Done />;
    default:
      return <Step1Profile />;
  }
}
