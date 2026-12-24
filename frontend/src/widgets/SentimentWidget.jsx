import React from "react";
import { Gauge } from "lucide-react";
import FearGreedGauge from "../components/FearGreedGauge.jsx";
import { Widget } from "../components/ui/index.jsx";

export default function SentimentWidget({ editing, onHide }) {
    return (
        <Widget title="Fear & Greed" icon={Gauge} editing={editing} onHide={onHide}>
            <FearGreedGauge />
        </Widget>
    );
}
