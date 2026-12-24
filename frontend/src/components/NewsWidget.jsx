import React from "react";
import { Clock, ExternalLink } from "lucide-react";

const formatDate = (unixSeconds) =>
    new Date(unixSeconds * 1000).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

const NewsWidget = ({ symbol, newsItems, error }) => (
    <div className="bg-white h-full rounded-lg shadow-md p-6 flex flex-col">
        <h2 className="font-bold mb-4">{symbol} news, past 7 days</h2>
        <div className="space-y-5 flex-1 overflow-y-auto">
            {error && <p className="text-sm text-red-600">{error}</p>}
            {!error && newsItems.length === 0 && <p className="text-sm text-gray-500">No recent news.</p>}
            {newsItems.map((item) => (
                <a
                    key={item.url}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex gap-4 border-b border-gray-100 pb-5 last:border-0"
                >
                    {item.image && <img src={item.image} alt="" className="w-28 h-20 object-cover rounded-lg flex-shrink-0" />}
                    <div className="min-w-0">
                        <div className="flex items-start justify-between gap-2">
                            <h3 className="font-semibold group-hover:text-indigo-600 line-clamp-2">{item.headline}</h3>
                            <ExternalLink size={14} className="flex-shrink-0 mt-1 text-gray-400" />
                        </div>
                        <div className="flex items-center gap-3 text-xs text-gray-500 mt-2">
                            <span className="font-medium">{item.source}</span>
                            <span className="flex items-center gap-1">
                                <Clock size={12} /> {formatDate(item.published)}
                            </span>
                        </div>
                    </div>
                </a>
            ))}
        </div>
    </div>
);

export default NewsWidget;
