import React, { useState, useEffect, useCallback } from 'react';
import './CustomerInsight.css'; // Import the CSS file
import Navbar from './Navbar'; // Assuming Navbar component exists

// --- Icons ---
import {
    ShoppingBag, Users, TrendingUp, TrendingDown, UserPlus, Award, MapPin as MapIcon,
    Loader, AlertCircle, BarChart2, PieChart as PieChartIcon, Map, Zap
} from 'lucide-react';

// --- Charts ---
import {
    Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart,
    Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList
} from 'recharts';

// --- UI Card Components (Relies on CSS) ---
const Card = React.forwardRef(({ className, children, ...props }, ref) => (
    <div ref={ref} className={`card ${className || ''}`} {...props}> {children} </div>
));
const CardHeader = React.forwardRef(({ className, children, ...props }, ref) => (
    <div ref={ref} className={`card-header ${className || ''}`} {...props}> {children} </div>
));
const CardTitle = React.forwardRef(({ className, children, icon: Icon, ...props }, ref) => (
    <h3 ref={ref} className={`card-title ${className || ''}`} {...props}>
        {Icon && <Icon className="card-title-icon" />}
        {children}
    </h3>
));
const CardDescription = React.forwardRef(({ className, children, ...props }, ref) => (
     <p ref={ref} className={`card-description ${className || ''}`} {...props}>{children}</p>
));
const CardContent = React.forwardRef(({ className, children, ...props }, ref) => (
    <div ref={ref} className={`card-content ${className || ''}`} {...props}> {children} </div>
));

// --- Loading / Error States (Relies on CSS) ---
const LoadingIndicator = ({ message = "Loading Customer Insights..." }) => (
    <div className="loading-indicator">
        <Loader className="loading-spinner" />
        <span className="loading-message">{message}</span>
    </div>
);
const ErrorDisplay = ({ message = "An error occurred." }) => (
     <div className="error-display">
        <AlertCircle className="error-icon" />
        <span className="error-message">{message}</span>
    </div>
);

// --- Main Dashboard Component ---
const CustomerInsight = () => {
    // --- State, API, Colors, Fetching, Helpers, useMemo hooks (Keep as before) ---
    const [insights, setInsights] = useState(null);
    const [dashboardMetrics, setDashboardMetrics] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const API_BASE_URL = 'http://127.0.0.1:5000';
    const INSIGHTS_API_URL = "http://127.0.0.1:5000/api/customer_insights_data";

    const chartColors = ['#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#9333ea', '#db2777', '#3b82f6', '#0d9488'];

    const fetchData = useCallback(async () => {
         setLoading(true); setError(null); console.log(`Workspaceing data from: ${INSIGHTS_API_URL}`);
         try {
             const response = await fetch(INSIGHTS_API_URL);
             if (!response.ok) {
                 let errorMsg = `HTTP error! Status: ${response.status} ${response.statusText}`;
                 try { const errorData = await response.json(); errorMsg = errorData.message || errorMsg; }
                 catch (jsonError) { console.warn("Could not parse error response as JSON."); try { const errorText = await response.text(); console.error("Non-JSON error response text:", errorText); } catch { /* ignore */ } }
                 throw new Error(errorMsg);
             }
             const data = await response.json();
             if (data?.insights && data?.dashboard_metrics) {
                 setInsights(data.insights); setDashboardMetrics(data.dashboard_metrics); console.log("Fetched Data:", data);
             } else { throw new Error("Invalid data structure received from API"); }
         } catch (err) { console.error('Error fetching customer insights data:', err); setError(err.message || "Failed to fetch data from server."); setInsights(null); setDashboardMetrics(null); }
         finally { setLoading(false); }
      }, [INSIGHTS_API_URL]);

     useEffect(() => { fetchData(); }, [fetchData]);

     const formatCurrency = useCallback((value) => {
         if (value == null || isNaN(value)) return '$0';
         return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
      }, []);
     const formatPercentage = useCallback((value) => {
         if (value == null || isNaN(value)) return '0.0%';
         return `${value.toFixed(1)}%`;
     }, []);
     const formatNumber = useCallback((value) => {
         if (value == null || isNaN(value)) return '0';
         if (Math.abs(value) >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
         if (Math.abs(value) >= 1000) return `${(value / 1000).toFixed(1)}K`;
         return Math.round(value).toString();
      }, []);

     const newReturningData = React.useMemo(() => {
         if (!dashboardMetrics?.new_vs_returning?.labels?.length) return [];
         return dashboardMetrics.new_vs_returning.labels.map((label, index) => ({ label, new: dashboardMetrics.new_vs_returning.new?.[index] ?? 0, returning: dashboardMetrics.new_vs_returning.returning?.[index] ?? 0, }));
     }, [dashboardMetrics]);
     const ageData = React.useMemo(() => {
         if (!insights?.age_distribution?.labels?.length) return [];
         return insights.age_distribution.labels.map((label, index) => ({ label, value: insights.age_distribution.values?.[index] ?? 0, }));
      }, [insights]);
     const topSourcesData = React.useMemo(() => {
          if (!dashboardMetrics?.top_sources?.labels?.length) return [];
          return dashboardMetrics.top_sources.labels.map((label, index) => ({ name: label, value: dashboardMetrics.top_sources.values?.[index] ?? 0, }));
     }, [dashboardMetrics]);
     const storeRevenueData = React.useMemo(() => {
         if (!dashboardMetrics?.stores?.length) return [];
         return [...dashboardMetrics.stores].filter(store => store.revenue > 0).sort((a, b) => b.revenue - a.revenue).slice(0, 10);
     }, [dashboardMetrics]);


    // --- Render Logic ---
    if (loading) { return ( <div className="dashboard-page-container"><Navbar /><main className="dashboard-main-content"><LoadingIndicator /></main></div> ); }
    if (error) { return ( <div className="dashboard-page-container"><Navbar /><main className="dashboard-main-content"><ErrorDisplay message={`Error loading insights: ${error}`} /></main></div> ); }
    if (!insights || !dashboardMetrics) { return ( <div className="dashboard-page-container"><Navbar /><main className="dashboard-main-content"><ErrorDisplay message="No customer data found or loaded. Please upload data first." /></main></div> ); }

    // --- Main Dashboard Render (Using simple class names for CSS targeting) ---
    return (
        <div className="dashboard-page-container">
            <Navbar /> {/* Assumes Navbar handles its own styling */}
            <main className="dashboard-main-content">
                <h1 className="dashboard-title">Customer Insights Dashboard</h1>

                {/* --- Top KPI Row --- */}
                <div className="kpi-grid">
                    {[
                       { Icon: ShoppingBag, label: 'Avg. Order Value', value: formatCurrency(dashboardMetrics.aov), color: 'blue' },
                       { Icon: Users, label: 'Total Customers', value: dashboardMetrics.total_customers?.toLocaleString() ?? 'N/A', color: 'indigo' },
                       { Icon: dashboardMetrics.revenue_growth >= 0 ? TrendingUp : TrendingDown, label: 'Revenue Growth', value: formatPercentage(dashboardMetrics.revenue_growth), color: dashboardMetrics.revenue_growth >= 0 ? 'green' : 'red' },
                       { Icon: UserPlus, label: 'Churn Rate', value: formatPercentage(dashboardMetrics.churn_rate), color: 'red' },
                       { Icon: Award, label: 'Est. CLV', value: formatCurrency(dashboardMetrics.clv), color: 'purple' },
                    ].map((kpi) => (
                        <div key={kpi.label} className={`kpi-card kpi-card-${kpi.color}`}>
                            {/* Use specific classes for CSS targeting */}
                            <div className={`kpi-icon-wrapper kpi-icon-${kpi.color}`}>
                                <kpi.Icon className="kpi-icon"/>
                            </div>
                            <div>
                                <p className="kpi-label">{kpi.label}</p>
                                <p className={`kpi-value kpi-value-${kpi.color}`}>{kpi.value}</p>
                            </div>
                        </div>
                    ))}
                </div>

                {/* --- Main Dashboard Grid --- */}
                <div className="main-grid">
                    {/* --- Left Column --- */}
                    <div className="main-grid-left-col">
                        {/* Visitor Chart */}
                        <Card className="visitor-chart-card">
                             <CardHeader>
                                <CardTitle icon={BarChart2}><span className="card-title-text">New vs Returning Visitors</span></CardTitle>
                            </CardHeader>
                             <CardContent className="card-content-chart">
                                 {newReturningData.length > 0 ? (
                                     <ResponsiveContainer width="100%" height={300}>
                                         <LineChart data={newReturningData} margin={{ top: 5, right: 25, left: 5, bottom: 5 }}>
                                             <CartesianGrid className="chart-grid" />
                                             <XAxis dataKey="label" className="chart-axis chart-xaxis"/>
                                             <YAxis className="chart-axis chart-yaxis" tickFormatter={formatNumber}/>
                                             <Tooltip wrapperClassName="chart-tooltip-wrapper" contentStyle={{ padding: '0px' }} cursor={{ stroke: '#cbd5e1', strokeWidth: 1, strokeDasharray: '3 3'}} content={<CustomTooltip />} />
                                             <Legend className="chart-legend"/>
                                             <Line type="monotone" dataKey="new" stroke={chartColors[0]} name="New" strokeWidth={2.5} dot={false} activeDot={{ r: 5, strokeWidth: 2, fill: '#fff', stroke: chartColors[0] }}/>
                                             <Line type="monotone" dataKey="returning" stroke={chartColors[1]} name="Returning" strokeWidth={2.5} dot={false} activeDot={{ r: 5, strokeWidth: 2, fill: '#fff', stroke: chartColors[1] }}/>
                                         </LineChart>
                                     </ResponsiveContainer>
                                 ) : ( <p className="no-data-message">No visitor data available.</p> )}
                             </CardContent>
                        </Card>

                         {/* Store Revenue Bar Chart */}
                        <Card className="store-chart-card">
                            <CardHeader>
                                <CardTitle icon={Map}>Store Performance (Top 10)</CardTitle>
                                <CardDescription>By Total Revenue</CardDescription>
                            </CardHeader>
                             <CardContent className="card-content-chart">
                                 {storeRevenueData.length > 0 ? (
                                     <ResponsiveContainer width="100%" height={350}>
                                         <BarChart data={storeRevenueData} layout="vertical" margin={{ top: 5, right: 50, left: 10, bottom: 5 }}>
                                             <CartesianGrid className="chart-grid" horizontal={false}/>
                                             <XAxis type="number" dataKey="revenue" className="chart-axis chart-xaxis" tickFormatter={formatNumber} />
                                             <YAxis type="category" dataKey="name" width={100} className="chart-axis chart-yaxis-category" interval={0}/>
                                             <Tooltip cursor={{ fill: 'rgba(226, 232, 240, 0.4)' }} formatter={(value) => formatCurrency(value)} wrapperClassName="chart-tooltip-wrapper" contentStyle={{ padding: '0px' }} content={<CustomTooltip />} />
                                             <Bar dataKey="revenue" name="Total Revenue" className="chart-bar" barSize={18}>
                                                 {storeRevenueData.map((entry, index) => (
                                                     <Cell key={`cell-${entry.name}`} fill={chartColors[index % chartColors.length]} />
                                                 ))}
                                                  <LabelList dataKey="revenue" position="right" formatter={formatNumber} className="chart-bar-label"/>
                                             </Bar>
                                         </BarChart>
                                     </ResponsiveContainer>
                                 ) : ( <p className="no-data-message">No store revenue data available.</p> )}
                             </CardContent>
                        </Card>
                    </div>

                    {/* --- Right Column --- */}
                    <div className="main-grid-right-col">
                        {/* Age Chart */}
                        <Card className="age-chart-card">
                           <CardHeader><CardTitle icon={Users}>Users by Age Group</CardTitle></CardHeader>
                           <CardContent className="card-content-chart">
                                {ageData.length > 0 ? (
                                    <ResponsiveContainer width="100%" height={270}>
                                        <BarChart data={ageData} layout="vertical" margin={{ top: 10, right: 30, left: 10, bottom: 0 }}>
                                            <CartesianGrid className="chart-grid" horizontal={false}/>
                                            <XAxis type="number" className="chart-axis chart-xaxis" tickFormatter={formatNumber}/>
                                            <YAxis type="category" dataKey="label" width={60} className="chart-axis chart-yaxis-category" interval={0}/>
                                            <Tooltip cursor={{ fill: 'rgba(226, 232, 240, 0.4)' }} wrapperClassName="chart-tooltip-wrapper" contentStyle={{ padding: '0px' }} content={<CustomTooltip formatter={(value) => `${value.toLocaleString()} Users`} />}/>
                                            <Bar dataKey="value" name="Users" className="chart-bar" barSize={16}>
                                                {ageData.map((entry, index) => ( <Cell key={`cell-${index}`} fill={chartColors[index % chartColors.length]} /> ))}
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                ) : ( <p className="no-data-message">No age data available.</p> )}
                            </CardContent>
                        </Card>

                         {/* Top Sources Chart */}
                        <Card className="sources-chart-card">
                            <CardHeader><CardTitle icon={PieChartIcon}>Top Acquisition Sources</CardTitle></CardHeader>
                            <CardContent className="card-content-chart">
                                {topSourcesData.length > 0 ? (
                                    <ResponsiveContainer width="100%" height={270}>
                                         <PieChart margin={{ top: 0, right: 0, bottom: 45, left: 0 }}>
                                             <Pie data={topSourcesData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius="80%" innerRadius="55%" paddingAngle={3} labelLine={false}>
                                                {topSourcesData.map((entry, index) => ( <Cell key={`cell-${index}`} fill={chartColors[index % chartColors.length]} stroke={'#fff'} strokeWidth={2}/> ))}
                                                <LabelList dataKey="value" content={<CustomPieLabel colors={chartColors} />} />
                                             </Pie>
                                             <Tooltip wrapperClassName="chart-tooltip-wrapper" contentStyle={{ padding: '0px' }} content={<CustomTooltip formatter={(value) => `${value.toLocaleString()} Customers`}/>} />
                                             <Legend iconType="circle" wrapperClassName="chart-legend" />
                                         </PieChart>
                                     </ResponsiveContainer>
                                ) : ( <p className="no-data-message">No source data available.</p> )}
                            </CardContent>
                        </Card>

                         {/* Quick Insights List */}
                        <Card className="quick-insights-card">
                             <CardHeader><CardTitle icon={Zap}>Quick Insights</CardTitle></CardHeader>
                             <CardContent className="quick-insights-content">
                                 <div className="insight-section">
                                     <h4 className="insight-section-title">Top Segments (Revenue):</h4>
                                     {insights?.top_segments_revenue && Object.keys(insights.top_segments_revenue).length > 0 ? (
                                         <ul className="quick-insights-list">
                                             {Object.entries(insights.top_segments_revenue).slice(0,3).map(([segment, revenue], idx) => (
                                                 <li key={segment}>
                                                     <span className="insight-label"><span className="insight-rank">{idx+1}.</span>{segment}</span>
                                                     <span className="insight-value revenue">{formatCurrency(revenue)}</span>
                                                 </li> ))}
                                         </ul> ) : <p className="no-data-message">No segment data available.</p>}
                                 </div>
                                  <hr className="insight-separator"/>
                                 <div className="insight-section">
                                     <h4 className="insight-section-title">Top Product Pairs:</h4>
                                      {dashboardMetrics?.upselling_cross_selling && dashboardMetrics.upselling_cross_selling.length > 0 ? (
                                          <ul className="quick-insights-list">
                                              {dashboardMetrics.upselling_cross_selling.slice(0,3).map((item, index) => (
                                                  <li key={index}>
                                                      <span className="insight-label">
                                                        <span className="product-pair">{item.product1}</span> + <span className="product-pair">{item.product2}</span>
                                                      </span>
                                                      <span className="insight-value pair-count">({item.frequency} times)</span>
                                                   </li> ))}
                                          </ul> ) : <p className="no-data-message">No product pair data available.</p>}
                                 </div>
                             </CardContent>
                         </Card>

                    </div> {/* End Right Column */}
                 </div> {/* End Main Grid */}
            </main> {/* End Main Content Area */}
        </div> // End Page Container
    );
};


// --- Custom Tooltip for Recharts ---
const CustomTooltip = ({ active, payload, label, formatter }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    const value = payload[0].value;
    const name = payload[0].name;

    return (
      <div className="custom-recharts-tooltip"> {/* Use class for CSS */}
        <p className="tooltip-label">{label || data.name || 'Data Point'}</p>
        <p className="tooltip-desc">
          <span style={{ color: payload[0].fill || payload[0].stroke || '#8884d8' }}>{name || 'Value'}: </span> {/* Use fill/stroke */}
          {formatter ? formatter(value, name) : (typeof value === 'number' ? value.toLocaleString() : value)} {/* Handle non-numbers */}
        </p>
      </div>
    );
  }
  return null;
};

// --- Custom Label for Pie Chart ---
const RADIAN = Math.PI / 180;
const CustomPieLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent, index, name, value, colors }) => {
    if (percent < 0.05) return null; // Hide small labels
    const radius = innerRadius + (outerRadius - innerRadius) * 0.55; // Adjust position
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    return (
        <text x={x} y={y} fill="#fff" textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight="bold" className="chart-pie-label"> {/* Add class */}
            {`${(percent * 100).toFixed(0)}%`}
        </text>
    );
};


export default CustomerInsight;