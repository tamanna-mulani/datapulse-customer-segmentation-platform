import React, { useState, useEffect, useCallback } from 'react';
import './CustomerSegmentation.css'; // Import the CSS file
import Navbar from './Navbar'; // Assuming Navbar component exists

// --- Icons ---
import {
    ShoppingBag, Users, TrendingUp, TrendingDown, UserPlus, Award, MapPin as MapIcon,
    Loader, AlertCircle, BarChart2, PieChart as PieChartIcon, Map, Zap,
    ScanSearch, Target, FileText, HelpCircle, Settings, Play, Activity
} from 'lucide-react';

// --- Charts ---
import {
    Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart,
    Pie, PieChart, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis, LabelList
} from 'recharts';


// --- Helper Functions (Defined outside the component) ---
const formatCurrency = (value) => {
    if (value == null || isNaN(value)) return '$0';
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
 };
const formatPercentage = (value) => {
    // Expects value like 15.1 for 15.1%
    if (value == null || isNaN(value)) return '0.0%';
    return `${value.toFixed(1)}%`;
};
const formatNumber = (value) => {
    if (value == null || isNaN(value)) return '0';
    if (Math.abs(value) >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
    if (Math.abs(value) >= 1000) return `${(value / 1000).toFixed(1)}K`;
    return Math.round(value).toString();
 };
const formatDistribution = (dist) => {
    if (!dist || typeof dist !== 'object' || Object.keys(dist).length === 0) return 'N/A';
    return Object.entries(dist)
        .sort(([, a], [, b]) => parseFloat(b.replace('%','')) - parseFloat(a.replace('%','')))
        .slice(0, 2)
        .map(([key, value]) => `${key.charAt(0).toUpperCase() + key.slice(1)}: ${value}`)
        .join(', ');
};

// --- Helper function for basic Persona naming (JS Version) ---
const getPersonaName = (profile) => {
    if (!profile) return "Unknown Segment";

    // --- !!! CUSTOMIZE THIS LOGIC BASED ON YOUR DATA ANALYSIS !!! ---
    // Get average values safely from the profile object received from backend
    const income = profile.avg_annual_income ?? 0;
    const spending = profile.avg_spending_score ?? 0;
    const freq = profile.avg_purchase_frequency ?? 0;
    const loyalty = profile.avg_customer_loyalty_score ?? 0; // Ensure backend sends this key if you use it

    // Example Thresholds (ADJUST THESE!)
    const incomeHigh = 75000; const incomeMid = 40000;
    const spendingHigh = 70; const spendingMid = 40;
    const freqHigh = 5; const freqMid = 2;
    const loyaltyHigh = 7; const loyaltyMid = 4;

    // Example Rules (Customize order and logic):
    if (income >= incomeHigh && spending >= spendingHigh) return "High Income / High Spenders";
    if (income >= incomeHigh && spending < spendingMid) return "Affluent but Cautious";
    if (loyalty >= loyaltyHigh && freq >= freqHigh) return "Active Loyalists";
     if (loyalty >= loyaltyHigh && freq < freqMid) return "Committed Low-Frequency";
    if (spending >= spendingHigh && income < incomeMid) return "Aspirational Spenders";
    if (freq < freqMid && spending < spendingMid) return "Low Engagement / At Risk";
    if (spending >= spendingMid && spending < spendingHigh && freq >= freqMid) return "Core Customers";
    if (spending < spendingMid && freq >= freqHigh) return "Frequent Bargain Hunters";

    // Fallback generic name
    return profile.segment_label || `Segment ${profile.segment_label?.split(' ')[1] || '?'}`; // Use original label if available
};

// Helper for basic Persona description (uses formatCurrency defined above)
const getPersonaDescription = (profile) => {
    if (!profile) return "Average customer profile.";
    const income = profile.avg_annual_income ?? 0;
    const spending = profile.avg_spending_score ?? 0;
    const freq = profile.avg_purchase_frequency ?? 0;
    const loyalty = profile.avg_customer_loyalty_score ?? 0;
    const purchases = profile.avg_total_annual_purchases ?? 0;

    // Example descriptions linked to persona names (customize!)
    const persona = getPersonaName(profile); // Get the name first
    if (persona === "High Income / High Spenders") return `High income (${formatCurrency(income)}) and high spending score (${spending?.toFixed(0)}). Values premium products.`;
    if (persona === "Active Loyalists") return `Highly loyal (Score: ${loyalty?.toFixed(1)}), average spending (${formatCurrency(purchases)}) but frequent purchases (${freq?.toFixed(1)}/mo).`;
    if (persona === "Low Engagement / At Risk") return `Infrequent purchases (${freq?.toFixed(1)}/mo) and low spending score (${spending?.toFixed(0)}). Needs re-engagement.`;
    // Add descriptions for other personas...

    // Fallback description
    return `Balanced profile. Avg Income: ${formatCurrency(income)}, Avg Spending Score: ${spending?.toFixed(0)}.`;
};
// Helper for suggested actions
const getSuggestedActions = (profile) => {
    if (!profile) return "Standard marketing campaigns.";
    // Use persona name for suggestions (customize!)
    const persona = getPersonaName(profile);

    if (persona === "High Income / High Spenders") return "Offer premium loyalty program, exclusive previews, personalized high-ticket recommendations.";
    if (persona === "Active Loyalists") return "Reward loyalty, early access to sales, referral bonuses, solicit feedback.";
    if (persona === "Low Engagement / At Risk") return "Win-back campaigns, targeted discounts on preferred categories, surveys to understand needs.";
    if (persona === "Affluent but Cautious") return "Highlight value, quality, and durability. Offer bundles or high-value services.";
    if (persona === "Aspirational Spenders") return "Offer financing options (BNPL), showcase trends, use influencer marketing.";
    if (persona === "Frequent Bargain Hunters") return "Promote sales events, clearance items, bundle deals, value packs.";
    // Add actions for other personas...

    return "Content marketing based on category preference, general promotions.";
};
// Custom Tooltip for Recharts
const CustomTooltip = ({ active, payload, label, formatter }) => { /* ... as before ... */
    if (!active || !payload || !payload.length) return null;
    const data = payload[0].payload; const value = payload[0].value; const name = payload[0].name;
    return ( <div className="custom-recharts-tooltip"><p className="tooltip-label">{label || data.name || 'DP'}</p><p className="tooltip-desc"><span style={{ color: payload[0].fill || payload[0].stroke || '#8884d8' }}>{name || 'Val'}: </span>{formatter ? formatter(value, name, data) : (typeof value === 'number' ? value.toLocaleString() : value)}</p></div> );
};
// Custom Tooltip for Scatter Chart
const CustomScatterTooltip = ({ active, payload }) => { /* ... as before ... */
    if (!active || !payload || !payload.length) return null;
    const data = payload[0].payload;
    return ( <div className="custom-recharts-tooltip"><p className="tooltip-label">Cust ID: {data?.id ?? 'N/A'}</p><p className="tooltip-desc" style={{ color: payload[0].color }}>{payload[0].name || 'Seg N/A'}</p><p className="tooltip-desc">Income: {formatCurrency(data?.x ?? 0)}</p><p className="tooltip-desc">Score: {data?.y ?? 0}</p></div> );
};
// Custom Label for Pie Chart
const RADIAN = Math.PI / 180;
const CustomPieLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => { /* ... as before ... */
    if (percent < 0.05) return null;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.6; const x = cx + radius * Math.cos(-midAngle * RADIAN); const y = cy + radius * Math.sin(-midAngle * RADIAN);
    return ( <text x={x} y={y} fill="#fff" textAnchor="middle" dominantBaseline="central" fontSize={9} fontWeight="bold" className="chart-pie-label"> {`${(percent * 100).toFixed(0)}%`} </text> );
};


// --- UI Card Components (Now rely on CSS file for styling) ---
// (Definitions for Card, CardHeader, CardTitle, CardDescription, CardContent, Button as before)
const Card = React.forwardRef(({ className, children, ...props }, ref) => ( <div ref={ref} className={`card ${className || ''}`} {...props}> {children} </div> ));
const CardHeader = React.forwardRef(({ className, children, ...props }, ref) => ( <div ref={ref} className={`card-header ${className || ''}`} {...props}> {children} </div> ));
const CardTitle = React.forwardRef(({ className, children, icon: Icon, ...props }, ref) => ( <h3 ref={ref} className={`card-title ${className || ''}`} {...props}>{Icon && <Icon className="card-title-icon" />}{children}</h3> ));
const CardDescription = React.forwardRef(({ className, children, ...props }, ref) => ( <p ref={ref} className={`card-description ${className || ''}`} {...props}>{children}</p> ));
const CardContent = React.forwardRef(({ className, children, ...props }, ref) => ( <div ref={ref} className={`card-content ${className || ''}`} {...props}> {children} </div> ));
const Button = ({ children, onClick, disabled, className, icon: Icon, ...props }) => ( <button onClick={onClick} disabled={disabled} className={`button ${className || ''} ${disabled ? 'button-disabled' : ''}`} {...props}>{Icon && <Icon className="button-icon" />}{children}</button> );


// --- Loading / Error States (Now rely on CSS file) ---
const LoadingIndicator = ({ message = "Calculating Segments..." }) => ( <div className="loading-indicator"> <Loader className="loading-spinner" /> <span className="loading-message">{message}</span> </div> );
const ErrorDisplay = ({ message = "An error occurred." }) => ( <div className="error-display"> <AlertCircle className="error-icon" /> <span className="error-message">{message}</span> </div> );


// --- Main Segmentation Component ---
const CustomerSegmentation = () => {
    // --- State ---
    const [segmentationData, setSegmentationData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isCalculating, setIsCalculating] = useState(false);
    const [error, setError] = useState(null);
    const [kValue, setKValue] = useState(5);
    const [kInput, setKInput] = useState('5');

    // --- API Endpoint ---
    const API_BASE_URL = 'http://127.0.0.1:5000';
    const SEGMENTATION_API_URL = `${API_BASE_URL}/api/segmentation_data`;

    // --- Chart Colors ---
    const segmentColors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#a855f7', '#ec4899', '#6366f1', '#14b8a6', '#f43f5e', '#84cc16'];

    // --- Data Fetching ---
    const fetchSegmentationData = useCallback(async (k_to_fetch) => {
        if (k_to_fetch < 2) { setError("Number of segments (K) must be at least 2."); return; }
        setIsCalculating(true); setError(null);
        console.log(`Workspaceing segmentation data for K=${k_to_fetch}...`);
        try {
            const response = await fetch(`${SEGMENTATION_API_URL}?k=${k_to_fetch}`);
            if (!response.ok) {
                let errorMsg = `HTTP error! Status: ${response.status} ${response.statusText}`;
                try { const errorData = await response.json(); errorMsg = errorData.message || errorMsg; }
                catch { console.warn("Could not parse error response as JSON."); try { const errorText = await response.text(); console.error("Non-JSON error response text:", errorText); } catch { /* ignore */ } }
                throw new Error(errorMsg);
            }
            const data = await response.json();
            console.log("Segmentation Data Received:", data);
            if (data?.kpi_data && data?.segment_distribution && data?.scatter_data && data?.segment_profiles) { // Check for presence
                 setSegmentationData(data); setKValue(data.kpi_data.k_used); setKInput(data.kpi_data.k_used.toString());
            } else { throw new Error("Invalid or incomplete data structure received from segmentation API"); }
        } catch (err) { console.error('Error fetching segmentation data:', err); setError(err.message || "Failed to fetch segmentation results."); setSegmentationData(null); }
        finally { setLoading(false); setIsCalculating(false); }
    }, [SEGMENTATION_API_URL]); // Only depends on URL

    useEffect(() => { fetchSegmentationData(kValue); }, []); // Fetch initial on mount


    const handleKChange = (event) => { setKInput(event.target.value); };
    const handleRunSegmentation = () => {
        const newK = parseInt(kInput, 10);
        if (!isNaN(newK) && newK >= 2 && newK <= 15) {
             if (newK !== kValue || !segmentationData) { // Fetch if K changed OR if data is missing
                fetchSegmentationData(newK);
             } else { console.log("K value hasn't changed and data exists."); }
        } else { alert("Please enter a valid number of segments (K between 2 and 15)."); }
    };


    // --- Render Logic ---
    if (loading && !segmentationData) { return ( <div className="dashboard-page-container"><Navbar /><main className="dashboard-main-content"><LoadingIndicator message="Loading Initial Segments..."/></main></div> ); }

    // Display error first if it exists (and not currently calculating a new result)
    if (error && !isCalculating) { return ( <div className="dashboard-page-container"><Navbar /><main className="dashboard-main-content"><ErrorDisplay message={`Error: ${error}`} /></main></div> ); }

    // Handle case where calculation might be ongoing but no data yet, or finished with no data
     if (!segmentationData && !loading) { return ( <div className="dashboard-page-container"><Navbar /><main className="dashboard-main-content"><ErrorDisplay message="No segmentation data could be processed or loaded." /></main></div> ); }

    // --- Main Dashboard Render ---
    return (
        <div className="dashboard-page-container">
            <Navbar />
            <main className="dashboard-main-content">
                <h1 className="dashboard-title">Customer Segmentation</h1>

                 {/* --- Error Display (Show non-blocking errors here too) --- */}
                 {error && isCalculating && <ErrorDisplay message={`Error during last calculation: ${error}. Retrying...`} /> }

                {/* --- Section 1: Overview & Controls --- */}
                 <Card className="controls-card">
                     {/* ... Controls Card Header/Content as before ... */}
                     <CardHeader><CardTitle icon={Settings}>Segmentation Settings</CardTitle></CardHeader>
                     <CardContent className="controls-content">
                        <div className="k-input-group">
                            <label htmlFor="k-value-input">Number of Segments (K):</label>
                            <input type="number" id="k-value-input" min="2" max="15" value={kInput} onChange={handleKChange} disabled={isCalculating} className="k-input"/>
                            <Button onClick={handleRunSegmentation} disabled={isCalculating} className="run-button" icon={isCalculating ? Loader : Play}>
                                {isCalculating ? 'Calculating...' : 'Run Segmentation'}
                            </Button>
                        </div>
                        {segmentationData?.kpi_data && (
                            <p className="written-insight">
                                Customers grouped into <strong>{segmentationData.kpi_data.k_used}</strong> segments.
                                {segmentationData.kpi_data.silhouette_score != null ? ` Average Silhouette Score: ${segmentationData.kpi_data.silhouette_score} (closer to 1 is better).` : ''}
                            </p>
                        )}
                    </CardContent>
                </Card>

                {/* Show KPIs only if data is loaded successfully */}
                {segmentationData && (
                    <>
                        <div className="kpi-grid">
                           {/* KPI Cards using segmentationData.kpi_data */}
                            <div className="kpi-card kpi-card-gray"><div className="kpi-icon-wrapper kpi-icon-gray"><Users className="kpi-icon"/></div><div><p className="kpi-label">Total Customers</p><p className="kpi-value">{segmentationData.kpi_data.total_customers?.toLocaleString() ?? 'N/A'}</p></div></div>
                            <div className="kpi-card kpi-card-gray"><div className="kpi-icon-wrapper kpi-icon-gray"><ScanSearch className="kpi-icon"/></div><div><p className="kpi-label">Segments (K)</p><p className="kpi-value">{segmentationData.kpi_data.k_used ?? 'N/A'}</p></div></div>
                            <div className="kpi-card kpi-card-gray"><div className="kpi-icon-wrapper kpi-icon-gray"><Activity className="kpi-icon"/></div><div><p className="kpi-label">Silhouette Score</p><p className="kpi-value">{segmentationData.kpi_data.silhouette_score ?? 'N/A'}</p></div></div>
                            <div className="kpi-card kpi-card-chart"><p className="kpi-label">Segment Sizes</p><div className="kpi-chart-container">{(segmentationData.segment_distribution?.values?.length > 0) ? (<ResponsiveContainer width="100%" height={60}><PieChart><Pie data={segmentationData.segment_distribution.values.map((v, i) => ({ n: segmentationData.segment_distribution.labels[i], v: v }))} dataKey="v" nameKey="n" cx="50%" cy="50%" outerRadius="100%" innerRadius="60%" paddingAngle={1}>{segmentationData.segment_distribution.values.map((e, i) => ( <Cell key={`cell-kpi-${i}`} fill={segmentColors[i % segmentColors.length]} stroke={segmentColors[i % segmentColors.length]}/> ))}</Pie><Tooltip wrapperClassName="chart-tooltip-wrapper" contentStyle={{ padding: '0px' }} content={<CustomTooltip formatter={(v, n) => `${v.toLocaleString()} Cust. (${segmentationData.segment_distribution.percentages[parseInt(n?.split(' ')[1])] || 0}%)`}/>} /></PieChart></ResponsiveContainer>) : <p className="no-data-message">...</p>}</div></div>
                            <div className="kpi-card kpi-card-gray"><div className="kpi-icon-wrapper kpi-icon-gray"><TrendingUp className="kpi-icon"/></div><div><p className="kpi-label">Largest Segment</p><p className="kpi-value">{segmentationData.kpi_data.largest_segment ? `${segmentationData.kpi_data.largest_segment.label} (${segmentationData.kpi_data.largest_segment.percentage}%)` : 'N/A'}</p></div></div>
                        </div>

                        {/* --- Section 2: Visualization --- */}
                        <div className="main-grid">
                            <div className="main-grid-left-col">
                                {/* Scatter Plot */}
                                <Card className="scatter-plot-card">
                                    <CardHeader><CardTitle icon={Users}>Segment Visualization</CardTitle><CardDescription>Annual Income vs. Spending Score</CardDescription></CardHeader>
                                    <CardContent className="card-content-chart">
                                        {(segmentationData.scatter_data?.length > 0) ? (
                                            <ResponsiveContainer width="100%" height={450}>
                                                <ScatterChart margin={{ top: 20, right: 30, bottom: 20, left: 20 }}>
                                                    <CartesianGrid className="chart-grid" />
                                                    <XAxis type="number" dataKey="x" name="Annual Income (USD)" unit="$" className="chart-axis chart-xaxis" tickFormatter={formatNumber} domain={['auto', 'auto']} label={{ value: "Annual Income (USD)", position: 'insideBottom', offset: -15, fontSize: 11, fill: '#64748b'}} />
                                                    <YAxis type="number" dataKey="y" name="Spending Score" className="chart-axis chart-yaxis" domain={[0, 100]} label={{ value: "Spending Score", angle: -90, position: 'insideLeft', offset: -5, fontSize: 11, fill: '#64748b'}}/>
                                                    <ZAxis type="number" dataKey="segment" range={[60, 60]} />
                                                    <Tooltip cursor={{ strokeDasharray: '3 3' }} wrapperClassName="chart-tooltip-wrapper" contentStyle={{ padding: '0px' }} content={<CustomScatterTooltip />} />
                                                    <Legend formatter={(value, entry) => entry.payload.name } iconType="circle" wrapperStyle={{fontSize: '12px'}}/>
                                                    { Array.from(new Set(segmentationData.scatter_data.map(p => p.segment))).sort((a,b) => a-b).map((segId, index) => (
                                                         <Scatter key={`segment-${segId}`} name={`Segment ${segId}`} data={segmentationData.scatter_data.filter(p => p.segment === segId)} fill={segmentColors[index % segmentColors.length]} shape="circle" />
                                                    ))}
                                                </ScatterChart>
                                            </ResponsiveContainer>
                                        ) : (<p className="no-data-message">No data available for scatter plot.</p>)}
                                    </CardContent>
                                </Card>
                            </div>
                             <div className="main-grid-right-col">
                                 {/* Segment Size Bar Chart */}
                                 <Card className="segment-size-chart-card">
                                     <CardHeader><CardTitle icon={BarChart2}>Segment Sizes</CardTitle></CardHeader>
                                     <CardContent className="card-content-chart">
                                        {(segmentationData.segment_distribution?.values?.length > 0) ? (
                                            <ResponsiveContainer width="100%" height={450}>
                                                 <BarChart data={segmentationData.segment_distribution.values.map((value, index) => ({ name: segmentationData.segment_distribution.labels[index], value: value, percent: segmentationData.segment_distribution.percentages[index] }))} layout="vertical" margin={{ top: 5, right: 40, left: 10, bottom: 5 }}>
                                                    <CartesianGrid className="chart-grid" horizontal={false}/>
                                                    <XAxis type="number" dataKey="value" className="chart-axis chart-xaxis" tickFormatter={formatNumber}/>
                                                    <YAxis type="category" dataKey="name" width={80} className="chart-axis chart-yaxis-category" interval={0}/>
                                                    <Tooltip wrapperClassName="chart-tooltip-wrapper" contentStyle={{ padding: '0px' }} content={<CustomTooltip formatter={(value, name, props) => `${value.toLocaleString()} Customers (${props?.payload?.percent || 0}%)`}/>} />
                                                    <Bar dataKey="value" name="Customer Count" className="chart-bar" barSize={25} radius={[0, 4, 4, 0]}>
                                                        {segmentationData.segment_distribution.values.map((entry, index) => ( <Cell key={`cell-size-${index}`} fill={segmentColors[index % segmentColors.length]} /> ))}
                                                    </Bar>
                                                 </BarChart>
                                             </ResponsiveContainer>
                                        ) : (<p className="no-data-message">No segment distribution data.</p>)}
                                    </CardContent>
                                 </Card>
                             </div>
                        </div>

                        {/* --- Section 3: Profiles --- */}
                         <Card className="segment-profiles-card">
                             <CardHeader><CardTitle icon={FileText}>Detailed Segment Profiles</CardTitle></CardHeader>
                             <CardContent className="profile-table-container">
                                 {(segmentationData.segment_profiles?.length > 0) ? (
                                     <table className="profile-table">
                                         <thead>
                                             <tr>
                                                 {/* Adjusted Headers to match common profile keys */}
                                                 <th>Segment</th><th>Customers</th><th>% Total</th>
                                                 <th>Avg Age</th><th>Avg Income</th><th>Avg Purchases</th>
                                                 <th>Avg Spend Score</th><th>Avg Freq.</th><th>Top Products</th><th>Gender Dist.</th><th>Region Dist.</th>
                                             </tr>
                                         </thead>
                                         <tbody>
                                             {segmentationData.segment_profiles.map((profile, index) => (
                                                 <tr key={profile.segment_label}>
                                                     <td className="segment-label-cell">
                                                        <span className="segment-color-dot" style={{ backgroundColor: segmentColors[index % segmentColors.length] }}></span>
                                                        {/* Use the JS helper function for the name */}
                                                        {getPersonaName(profile)}
                                                     </td>
                                                     <td>{profile.customer_count?.toLocaleString()}</td>
                                                     <td>{profile.customer_percentage?.toFixed(1)}%</td>
                                                     <td>{profile.avg_age?.toFixed(0)}</td>
                                                     <td>{formatCurrency(profile.avg_annual_income)}</td>
                                                     <td>{formatCurrency(profile.avg_total_annual_purchases)}</td>
                                                     <td>{profile.avg_spending_score?.toFixed(0)}</td>
                                                     <td>{profile.avg_purchase_frequency?.toFixed(1)}</td>
                                                     <td className="dist-cell">{formatDistribution(profile.dist_product_category_preference)}</td>
                                                     <td className="dist-cell">{formatDistribution(profile.dist_gender)}</td>
                                                     <td className="dist-cell">{formatDistribution(profile.dist_region)}</td>
                                                 </tr>
                                             ))}
                                         </tbody>
                                     </table>
                                 ) : (<p className="no-data-message">No segment profile data available.</p>)}
                             </CardContent>
                         </Card>

                         {/* --- Section 4: Predictions & Actions --- */}
                         <Card className="actions-card">
                             <CardHeader><CardTitle icon={Target}>Segment Personas & Actions</CardTitle></CardHeader>
                             <CardContent className="actions-content">
                                {(segmentationData.segment_profiles?.length > 0) ? (
                                     segmentationData.segment_profiles.map((profile, index) => (
                                        <div key={profile.segment_label} className="persona-action-item" style={{"--item-accent-color": segmentColors[index % segmentColors.length]}}>
                                            <h4 className="persona-title">
                                                <span className="segment-color-dot" style={{ backgroundColor: segmentColors[index % segmentColors.length] }}></span>
                                                 {/* Use the JS helper function for the name */}
                                                 {getPersonaName(profile)} ({profile.segment_label}) {/* Show both */}
                                            </h4>
                                            <p className="persona-description">{getPersonaDescription(profile)}</p>
                                            <p className="suggested-actions"><strong>Actions:</strong> {getSuggestedActions(profile)}</p>
                                        </div>
                                    ))
                                ) : (<p className="no-data-message">No profiles available for actions.</p>)}
                             </CardContent>
                         </Card>
                    </>
                )}
            </main>
        </div>
    );
};

export default CustomerSegmentation;