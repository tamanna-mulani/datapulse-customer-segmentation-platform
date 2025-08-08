import React, { useState, useEffect } from 'react';
import Navbar from './Navbar';
import './Dashboard.css';
import { Bar, Pie, Scatter } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, PointElement } from 'chart.js';
import AOV from '../assets/aov-icon.png';
import churn from '../assets/churn-icon.png';
import clv from '../assets/clv-icon.png';
import revenue from '../assets/revenue-icon.png';
ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, PointElement);

const Dashboard = () => {
    const [dashboardData, setDashboardData] = useState(null);

    useEffect(() => {
        fetch('http://localhost:5000/api/dashboard_data')
            .then(res => res.json())
            .then(data => {
                setDashboardData(data);
            });
    }, []);

    if (!dashboardData) {
        return <div>Loading...</div>;
    }

    const newVsReturningData = {
        labels: dashboardData.new_vs_returning.labels,
        datasets: [{
            label: 'New Customers',
            data: dashboardData.new_vs_returning.new,
            backgroundColor: '#037cc2'
        }, {
            label: 'Returning Customers',
            data: dashboardData.new_vs_returning.returning,
            backgroundColor: '#a8dcfb'
        }]
    };

    const topSourcesData = {
        labels: dashboardData.top_sources.labels,
        datasets: [{
            label: 'New Customers',
            data: dashboardData.top_sources.values,
            backgroundColor: '#36b4ff'
        }]
    };

    const customerLifecycleData = {
        labels: dashboardData.customer_lifecycle.labels,
        datasets: [{
            data: dashboardData.customer_lifecycle.values,
            backgroundColor: ['#00578a', '#039bf5', '#a8dcfb']
        }]
    };

    const hvcLvcData = {
        datasets: [{
            label: 'Customers',
            data: dashboardData.hvc_lvc.data,
            backgroundColor: 'rgba(54, 162, 235, 0.5)',
        }]
    };

    return (
        <div className="dashboard-page-container">
            <Navbar />
            <div className="dashboard-content">
                <h1>Dashboard</h1>

                <div className="metrics-container">
                    <div className="metric" style={{ backgroundColor: '#cae8ff' }}>
                        <h3>Average Order Value (AOV)</h3>
                        <div className="icon-value-container">
                            <img src={AOV} alt="AOV Icon" />
                            <div className="metric-value">{dashboardData.aov}</div>
                        </div>
                    </div>
                    <div className="metric" style={{ backgroundColor: '#cae8ff' }}>
                        <h3>Revenue Growth (%)</h3>
                        <div className="icon-value-container">
                            <img src={revenue} alt="Revenue Icon" />
                            <div className="metric-value">{dashboardData.revenue_growth}</div>
                        </div>
                    </div>
                    <div className="metric" style={{ backgroundColor: '#cae8ff' }}>
                        <h3>Customer Churn Rate (%)</h3>
                        <div className="icon-value-container">
                            <img src={churn} alt="Churn Icon" />
                            <div className="metric-value">{dashboardData.churn_rate}</div>
                        </div>
                    </div>
                    <div className="metric" style={{ backgroundColor: '#cae8ff' }}>
                        <h3>Customer Lifetime Value (CLV)</h3>
                        <div className="icon-value-container">
                            <img src={clv} alt="CLV Icon" />
                            <div className="metric-value">{dashboardData.clv}</div>
                        </div>
                    </div>
                </div>

                <div className="charts-container">
                    <div className="chart-wrapper">
                        <h2>New vs. Returning Customers</h2>
                        <Bar data={newVsReturningData} />
                    </div>
                    <div className="chart-wrapper">
                        <h2>Top Sources of New Customers</h2>
                        <Bar data={topSourcesData} />
                    </div>
                    <div className="chart-wrapper">
                        <h2>Customer Lifecycle Analysis</h2>
                        <Pie data={customerLifecycleData} />
                    </div>
                    <div className="chart-wrapper">
                        <h2>High-Value vs. Low-Value Customers</h2>
                        <Scatter data={hvcLvcData} />
                    </div>
                </div>

                <div className="table-container">
                    <h2>Upselling & Cross-Selling Potential</h2>
                    <table>
                        <thead>
                            <tr>
                                <th>Product 1</th>
                                <th>Product 2</th>
                                <th>Frequency</th>
                            </tr>
                        </thead>
                        <tbody>
                            {dashboardData.upselling_cross_selling.map((item, index) => (
                                <tr key={index}>
                                    <td>{item.product1}</td>
                                    <td>{item.product2}</td>
                                    <td>{item.frequency}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
       </div>
    );
};

export default Dashboard;