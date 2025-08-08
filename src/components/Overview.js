import React, { useState, useEffect } from 'react';
import Navbar from './Navbar';
import './Overview.css';
import greenArrow from '../assets/green-arrow.png';
import redArrow from '../assets/red-arrow.png';
import { Bar, Pie } from 'react-chartjs-2';
import { Chart as ChartJS } from 'chart.js/auto';

const Overview = () => {
    const [analysisResults, setAnalysisResults] = useState(null);

    useEffect(() => {
        fetch('http://localhost:5000/api/analysis_results')
            .then(res => res.json())
            .then(data => {
                setAnalysisResults(data);
                console.log("Analysis Results:", data);
            });
    }, []);

    if (!analysisResults) {
        return <div>Loading...</div>;
    }

    const monthlySalesData = {
        labels: analysisResults && analysisResults.monthly_sales ? Object.keys(analysisResults.monthly_sales) : [],
        datasets: [{
            label: 'Monthly Sales Revenue',
            data: analysisResults && analysisResults.monthly_sales ? Object.values(analysisResults.monthly_sales) : [],
            backgroundColor: '#4abdff',
        }],
    };

    const productSalesData = {
        labels: analysisResults && analysisResults.product_sales && Object.keys(analysisResults.product_sales).length > 0 ? Object.keys(analysisResults.product_sales) : [],
        datasets: [{
            data: analysisResults && analysisResults.product_sales && Object.values(analysisResults.product_sales).length > 0 ? Object.values(analysisResults.product_sales) : [],
            backgroundColor: ['#00578a', '#037cc2', '#039bf5', '#36b4ff', '#a8dcfb'],
        }],
    };

    return (
        <div className="overview-page-container">
            <Navbar />
            <div className="overview-content">
                <h1>Overview</h1>

                <div className="metrics-container">
                    <div className="metric">
                        <h3>Total Users/Customers</h3>
                        <div className="metric-value">
                            {analysisResults.total_customers}
                            <img src={greenArrow} alt="Up Arrow" className="arrow-icon" />
                        </div>
                        <p className="metric-update">Last updated just now.</p>
                    </div>
                    <div className="metric">
                        <h3>Active Users/Customers</h3>
                        <div className="metric-value">
                            {analysisResults.active_customers}
                            <img src={redArrow} alt="Down Arrow" className="arrow-icon" />
                        </div>
                        <p className="metric-update">Last updated just now.</p>
                    </div>
                    <div className="metric">
                        <h3>Customer Retention Rate</h3>
                        <div className="metric-value">
                            {analysisResults.retention_rate}
                            <img src={greenArrow} alt="Up Arrow" className="arrow-icon" />
                        </div>
                        <p className="metric-update">Last updated just now.</p>
                    </div>
                    <div className="metric">
                        <h3>Customer Engagement Score</h3>
                        <div className="metric-value">
                            {analysisResults.engagement_score}
                            <img src={greenArrow} alt="Up Arrow" className="arrow-icon" />
                        </div>
                        <p className="metric-update">Last updated just now.</p>
                    </div>
                </div>

                <div className="charts-container">
                    <div className="chart-wrapper bar-chart-container">
                        <h2 className="chart-title">Monthly Sales Revenue</h2>
                        <Bar
                            data={monthlySalesData}
                            options={{
                                indexAxis: 'y',
                                responsive: true,
                                maintainAspectRatio: false,
                                aspectRatio: 2,
                                plugins: {
                                    legend: {
                                        position: 'bottom'
                                    }
                                },
                                layout: {
                                    padding: {
                                        top: 20,
                                        bottom: 20,
                                        left: 20,
                                        right: 20
                                    }
                                }
                            }}
                        />
                    </div>
                    <div className="chart-wrapper pie-chart-container">
                        <h2 className="chart-title">Product-wise Sales Distribution</h2>
                        <Pie
                            data={productSalesData}
                            options={{
                                responsive: true,
                                maintainAspectRatio: false,
                                aspectRatio: 1,
                                plugins: {
                                    legend: {
                                        position: 'bottom',
                                    },
                                },
                                layout: {
                                    padding: {
                                        top: 20,
                                        bottom: 20,
                                        left: 20,
                                        right: 20
                                    }
                                }
                            }}
                        />
                        {console.log(productSalesData)}

                    </div>
                </div>
                <div><p>                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               </p></div>
                <div className="customers-table">
                    <h2>Significant Customers</h2>
                    <table>
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Email</th>
                                <th>Value</th>
                            </tr>
                        </thead>
                        <tbody>
                            {analysisResults && analysisResults.significant_customers && Array.isArray(analysisResults.significant_customers) && analysisResults.significant_customers.length > 0 ? (
                                analysisResults.significant_customers.map((customer, index) => (
                                    <tr key={index}>
                                        <td>{customer.name}</td>
                                        <td>{customer.email}</td>
                                        <td>{customer.value}</td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="3">No significant customers found.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default Overview;