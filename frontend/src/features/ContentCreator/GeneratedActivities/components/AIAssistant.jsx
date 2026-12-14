import { Compass } from "lucide-react";

function AIAssistant() {
    return (
        <section className="ai-assistant-card">

            <div className="ai-assistant-title">

                <div className="ai-assistant-icon">
                    <Compass size={11} />
                </div>

                <span>
                    OCEAN MAP PROCEDURE
                </span>

            </div>

            <p className="ai-assistant-intro">
                Published activities appear directly inside the matching Stage (1–5) on each student&apos;s module Ocean Activity Map.
                Students unlock the next stage and earn each stage reward badge by scoring 40%+.
            </p>

        </section>
    );
}

export default AIAssistant;