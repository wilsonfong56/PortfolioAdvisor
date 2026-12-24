import React, { useContext, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import BrokerPanel from "../components/BrokerPanel.jsx";
import ChatInterface from "../components/ChatInterface.jsx";
import Portfolio from "../components/Portfolio.jsx";
import { PortfolioContext } from "../components/PortfolioContext.jsx";

const DashboardPage = () => {
    const { refreshBroker } = useContext(PortfolioContext);
    const [searchParams, setSearchParams] = useSearchParams();

    // SnapTrade's Connection Portal returns here with ?broker=connected.
    useEffect(() => {
        if (searchParams.get("broker")) {
            refreshBroker();
            setSearchParams({}, { replace: true });
        }
    }, [searchParams, setSearchParams, refreshBroker]);

    return (
        <div className="max-w-[1500px] mx-auto px-4 py-6 flex flex-col xl:flex-row gap-6">
            <div className="xl:flex-[2] space-y-6 min-w-0">
                <BrokerPanel />
                <Portfolio />
            </div>
            <div className="xl:flex-[1] min-w-0">
                <ChatInterface />
            </div>
        </div>
    );
};

export default DashboardPage;
