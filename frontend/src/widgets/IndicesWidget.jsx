import React from "react";
import { BarChart3 } from "lucide-react";
import IndexTiles from "../components/IndexTiles.jsx";
import { Widget } from "../components/ui/index.jsx";

export default function IndicesWidget({ editing, onHide }) {
    return (
        <Widget title="Indices" icon={BarChart3} editing={editing} onHide={onHide}>
            <IndexTiles />
        </Widget>
    );
}
