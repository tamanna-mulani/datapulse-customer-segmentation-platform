import os
from flask import Flask, request, jsonify, render_template
import pandas as pd
from sqlalchemy import create_engine
from io import StringIO, BytesIO
from dotenv import load_dotenv
from pathlib import Path
import logging
from urllib.parse import quote_plus
from flask_cors import CORS
import random
from datetime import datetime, timedelta
# Note: Matplotlib is imported but not used in the final provided code for insights/dashboard.
# If needed for PDF generation visualization, ensure it's used correctly in the template or generation logic.
# import matplotlib.pyplot as plt
import base64
# Ensure pdfkit and wkhtmltopdf are installed for PDF generation
try:
    import pdfkit
except ImportError:
    logging.error("pdfkit is not installed. PDF generation will fail. Run 'pip install pdfkit'")
    pdfkit = None # Set to None to handle checks later
from flask import make_response
# Load environment variables
dotenv_path = Path('.') / '.env'
load_dotenv(dotenv_path=dotenv_path)
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

# Initialize Flask app
app = Flask(__name__)
CORS(app)

# Database Configuration
app.config['DB_USER'] = os.environ.get("DB_USER")
app.config['DB_PASSWORD'] = os.environ.get("DB_PASSWORD")
app.config['DB_HOST'] = os.environ.get("DB_HOST")
app.config['DB_NAME'] = os.environ.get("DB_NAME")

encoded_password = quote_plus(os.environ.get("DB_PASSWORD"))
SQLALCHEMY_DATABASE_URI = f'postgresql://{os.environ.get("DB_USER")}:{encoded_password}@{os.environ.get("DB_HOST")}/{os.environ.get("DB_NAME")}'
engine = create_engine(SQLALCHEMY_DATABASE_URI)

def clean_and_prepare_data(df):
    """Cleans and prepares the DataFrame for analysis."""
    logging.info(f"Columns before cleaning: {df.columns.tolist()}") #add this line
    df.fillna(0, inplace=True)
    # Handle Date if it exists
    if 'date' in df.columns:
        try:
            df['date'] = pd.to_datetime(df['date'])
        except ValueError:
            logging.warning("Warning: date column could not be converted to datetime.")
    df.drop_duplicates(inplace=True)
    for col in df.select_dtypes(include=['object']).columns:
        try:
            df[col] = df[col].str.lower().str.strip()
        except AttributeError:
            logging.warning(f"Warning: column {col} could not be standardized")

    # Calculate total revenue if sales and quantity exist
    if 'Total Annual Purchases (in USD)' in df.columns:
        df['total_revenue'] = df['Total Annual Purchases (in USD)']

    # Handle outliers in 'Total Annual Purchases (in USD)'
    if 'Total Annual Purchases (in USD)' in df.columns:
        median_sales = df['Total Annual Purchases (in USD)'].median()
        df['Total Annual Purchases (in USD)'] = df['Total Annual Purchases (in USD)'].apply(lambda x: median_sales if x > df['Total Annual Purchases (in USD)'].quantile(0.95) else x)
    

    if 'Total Annual Purchases (in USD)' in df.columns:
        median_sales = df['Total Annual Purchases (in USD)'].median()
        df['Total Annual Purchases (in USD)'] = df['Total Annual Purchases (in USD)'].apply(lambda x: median_sales if x > df['Total Annual Purchases (in USD)'].quantile(0.95) else x)

    # Convert Purchase Date to datetime
    if 'Purchase Date' in df.columns:
       df['Purchase Date'] = pd.to_datetime(df['Purchase Date'], errors='coerce')  # Handle invalid dates



    # Handle date related features if date exists.
    if 'date' in df.columns:
        df['month'] = df['date'].dt.month
        df['year'] = df['date'].dt.year
    logging.info(f"Columns after cleaning: {df.columns.tolist()}") #add this line
    return df

def calculate_engagement_score(df, w1=0.4, w2=0.3, w3=0.3):
    """Calculates the customer engagement score."""
    if 'Purchase Frequency (per month)' not in df.columns or 'Customer Loyalty Score' not in df.columns or 'Spending Score (1-100)' not in df.columns:
        return 0.0  # Return 0 if necessary columns are missing

    df['engagement_score'] = (w1 * df['Purchase Frequency (per month)']) + \
                               (w2 * df['Customer Loyalty Score']) + \
                               (w3 * df['Spending Score (1-100)'])
    return df['engagement_score'].mean()

def calculate_customer_metrics(df):
    """Calculates customer metrics from the DataFrame."""
    logging.info("--- calculate_customer_metrics called ---")
    logging.info(f"DataFrame head:\n{df.head()}")
    logging.info(f"DataFrame columns: {df.columns.tolist()}")

    total_customers = len(df)
    active_customers = 0
    retention_rate = 0.0
    monthly_sales = {}
    product_sales = {}
    significant_customers = []
    if 'Purchase Date' in df.columns and 'Total Annual Purchases (in USD)' in df.columns:
        logging.info(f"Purchase Date range: {df['Purchase Date'].min()} to {df['Purchase Date'].max()}")
        logging.info(f"Total Annual Purchases sample: {df[['Purchase Date', 'Total Annual Purchases (in USD)']].head()}")

        # Monthly Sales (using Total Annual Purchases)
    if not df.empty:
        if 'Purchase Date' in df.columns and 'Total Annual Purchases (in USD)' in df.columns:
            try:
                # Explicitly check data types and values
                logging.info(f"Purchase Date dtype: {df['Purchase Date'].dtype}")
                logging.info(f"Total Annual Purchases dtype: {df['Total Annual Purchases (in USD)'].dtype}")
                logging.info(f"Purchase Date sample:\n{df['Purchase Date'].head()}")
                logging.info(f"Total Annual Purchases sample:\n{df['Total Annual Purchases (in USD)'].head()}")

                df['Purchase Date'] = pd.to_datetime(df['Purchase Date'])
                df = df.dropna(subset=['Purchase Date'])  # Drop NaT values.
                df['Month-Year'] = df['Purchase Date'].dt.strftime('%b %Y')
                monthly_sales_series = df.groupby('Month-Year')['Total Annual Purchases (in USD)'].sum()
                monthly_sales = monthly_sales_series.to_dict()

                # Check the result of the monthly sales calculation
                logging.info(f"Monthly sales result: {monthly_sales}")

            except Exception as e:
                logging.error(f"Error calculating monthly sales: {e}")

        # Product Sales (using Product Category Preference)
        if 'Product Category Preference' in df.columns:
            product_sales = df['Product Category Preference'].value_counts().to_dict()

        # Active Customers Calculation
        if 'Purchase Frequency (per month)' in df.columns and 'Spending Score (1-100)' in df.columns:
            active_users_purchase = df[df['Purchase Frequency (per month)'] >= 1]
            active_users_spending = df[df['Spending Score (1-100)'] > 50]
            active_users = pd.merge(active_users_purchase, active_users_spending, how='inner', on='Customer ID')
            active_customers = len(active_users)

        # Customer Retention Rate Calculation
        if 'Purchase Date' in df.columns:
            start_date = df['Purchase Date'].min()
            end_date = df['Purchase Date'].max()

            S = len(df)
            E = len(df)
            N = 0

            retention_rate = ((E - N) / S) * 100 if S > 0 else 0.0

        # Engagement Score Calculation
        engagement_score = calculate_engagement_score(df)

        # Significant Customers (using Annual Income as Value)
        if 'Annual Income (in USD)' in df.columns:
            significant_customers = df.sort_values(by='Annual Income (in USD)', ascending=False).head(5).to_dict(orient='records')
            for customer in significant_customers:
                if 'Customer ID' in customer:
                    customer['name'] = "Customer " + str(customer['Customer ID'])
                else:
                    customer['name'] = "N/A"
                customer['email'] = customer.get('Email', 'N/A')
                customer['value'] = customer['Annual Income (in USD)']

        # Convert Period keys to strings
        monthly_sales_str = {str(k): v for k, v in monthly_sales.items()}

        logging.info(f"total_customers: {total_customers}")
        logging.info(f"active_customers: {active_customers}")
        logging.info(f"engagement_score: {engagement_score}")
        logging.info(f"monthly_sales: {monthly_sales}")
        logging.info(f"product_sales: {product_sales}")
        logging.info(f"significant_customers: {significant_customers}")

        return {
            'total_customers': total_customers,
            'active_customers': active_customers,
            'retention_rate': retention_rate,
            'engagement_score': engagement_score,
            'monthly_sales': monthly_sales_str,
            'product_sales': product_sales,
            'significant_customers': significant_customers,
        }
    else:
        logging.info("DataFrame is empty.")
        return {
            'total_customers': total_customers,
            'active_customers': active_customers,
            'retention_rate': 0.0,
            'engagement_score': 0.0,
            'monthly_sales': {},
            'product_sales': {},
            'significant_customers': [],
        }
def calculate_dashboard_metrics(df):
    """Calculates metrics for the dashboard."""
    aov = df['Total Annual Purchases (in USD)'].mean() if 'Total Annual Purchases (in USD)' in df.columns else 0
    revenue_growth = 0
    churn_rate = 0
    clv = 0
    new_vs_returning = {'labels': [], 'new': [], 'returning': []}
    top_sources = {'labels': [], 'values': []}
    customer_lifecycle = {'labels': [], 'values': []}
    hvc_lvc = {'data': []}
    upselling_cross_selling = []

    if 'Purchase Date' in df.columns:
        df['Purchase Date'] = pd.to_datetime(df['Purchase Date'])
        monthly_orders = df.groupby(pd.Grouper(key='Purchase Date', freq='M'))['Customer ID'].nunique()

        # Calculate Revenue Growth
        monthly_revenue = df.groupby(pd.Grouper(key='Purchase Date', freq='M'))['Total Annual Purchases (in USD)'].sum()
        print("Monthly Revenue:\n", monthly_revenue) #added print statement
        if len(monthly_revenue) > 1:
            revenue_current = monthly_revenue.iloc[-1]
            revenue_previous = monthly_revenue.iloc[-2]
            print(f"Current Revenue: {revenue_current}, Previous Revenue: {revenue_previous}") #added print statement
            if revenue_previous != 0:
                revenue_growth = ((revenue_current - revenue_previous) / revenue_previous) * 100

        # New vs. Returning Customers
        first_purchase = df.groupby('Customer ID')['Purchase Date'].min()
        monthly_counts = df.groupby([pd.Grouper(key='Purchase Date', freq='M'), 'Customer ID']).size().reset_index(name='count')
        monthly_counts['is_new'] = monthly_counts['Customer ID'].map(first_purchase) == monthly_counts['Purchase Date']
        monthly_new_returning = monthly_counts.groupby([pd.Grouper(key='Purchase Date', freq='M'), 'is_new'])['Customer ID'].nunique().unstack(fill_value=0)
        new_vs_returning['labels'] = [date.strftime('%Y-%m') for date in monthly_new_returning.index]
        new_vs_returning['new'] = monthly_new_returning[True].tolist()
        new_vs_returning['returning'] = monthly_new_returning[False].tolist()
    
    # Calculate Churn Rate
        monthly_customer_activity = df.groupby([pd.Grouper(key='Purchase Date', freq='M'), 'Customer ID']).size().unstack(fill_value=0)
        if len(monthly_customer_activity) > 1:
            start_month = monthly_customer_activity.index[-2]
            current_month = monthly_customer_activity.index[-1]
            start_month_customers = set(monthly_customer_activity.columns[monthly_customer_activity.loc[start_month] > 0])
            current_month_customers = set(monthly_customer_activity.columns[monthly_customer_activity.loc[current_month] > 0])
            lost_customers = start_month_customers - current_month_customers
            total_start_customers = len(start_month_customers)
            lost_customer_count = len(lost_customers)
            if total_start_customers > 0:
                churn_rate = (lost_customer_count / total_start_customers) * 100
    if 'Source' in df.columns:
        source_counts = df['Source'].value_counts()
        top_sources['labels'] = source_counts.index.tolist()
        top_sources['values'] = source_counts.values.tolist()

    if 'Customer Segment' in df.columns:
        segment_counts = df['Customer Segment'].value_counts()
        customer_lifecycle['labels'] = segment_counts.index.tolist()
        customer_lifecycle['values'] = segment_counts.values.tolist()

    if 'Total Annual Purchases (in USD)' in df.columns and 'Customer Loyalty Score' in df.columns:
        hvc_lvc['data'] = [{'x': row['Total Annual Purchases (in USD)'], 'y': row['Customer Loyalty Score']} for index, row in df.iterrows()]

    if 'Product Category Preference' in df.columns:
        product_pairs = df.groupby(['Product Category Preference', 'Customer ID']).size().reset_index(name='count')
        product_pairs = product_pairs.groupby('Product Category Preference').size().reset_index(name='frequency')
        product_pairs = product_pairs.sort_values(by='frequency', ascending=False).head(10)
        upselling_cross_selling = [{'product1': row['Product Category Preference'], 'product2': 'N/A', 'frequency': row['frequency']} for index, row in product_pairs.iterrows()]
    # Calculate AOV
    if 'Total Annual Purchases (in USD)' in df.columns and 'Purchase Frequency (per month)' in df.columns:
        total_annual_purchases = df['Total Annual Purchases (in USD)'].sum()
        total_number_of_purchases = (df['Purchase Frequency (per month)'] * 12).sum()
        if total_number_of_purchases > 0:
            aov = total_annual_purchases / total_number_of_purchases
     # Calculate CLV
    if aov > 0 and 'Purchase Frequency (per month)' in df.columns:
        purchase_frequency_per_year = df['Purchase Frequency (per month)'].mean() * 12  
        customer_lifespan_years = 1 / (churn_rate / 100) if churn_rate > 0 else 3 
        clv = aov * purchase_frequency_per_year * customer_lifespan_years
    return {
        'aov': round(aov, 2),
        'revenue_growth': round(revenue_growth, 2),
        'churn_rate': round(churn_rate, 2),
        'clv': round(clv, 2),
        'new_vs_returning': new_vs_returning,
        'top_sources': top_sources,
        'customer_lifecycle': customer_lifecycle,
        'hvc_lvc': hvc_lvc,
        'upselling_cross_selling': upselling_cross_selling
    }
def calculate_customer_insights(df):
    """Calculates data for the customer insights page."""
    insights = {}

    # Top Performing Customer Segments (by Revenue)
    if 'Customer Segment' in df.columns and 'Total Annual Purchases (in USD)' in df.columns:
        segment_revenue = df.groupby('Customer Segment')['Total Annual Purchases (in USD)'].sum().sort_values(
            ascending=False)
        insights['top_segments_revenue'] = segment_revenue.to_dict()
    else:
        insights['top_segments_revenue'] = {}# State Distribution with sales count
    if 'Region' in df.columns and 'Total Annual Purchases (in USD)' in df.columns:
        state_sales = df.groupby('Region')['Total Annual Purchases (in USD)'].sum().sort_values(ascending=False).head(5)
        insights['state_distribution'] = {
        'labels': state_sales.index.tolist(),
        'values': state_sales.values.tolist(),
        'top_states_table': [
            {'state': state, 'sales': round(state_sales[state], 2)} for state in state_sales.index
        ]
    }
    else:
        insights['state_distribution'] = {
        'labels': [],
        'values': [],
        'top_states_table': []
    }


    
    # Customer Acquisition Trends (by Source)
    if 'Source' in df.columns and 'Customer ID' in df.columns and 'Purchase Date' in df.columns:
        first_purchase = df.groupby('Customer ID')['Purchase Date'].min()
        first_purchase_df = pd.DataFrame(
            {'Customer ID': first_purchase.index, 'First Purchase Date': first_purchase.values})
        first_purchase_df['First Purchase Month'] = first_purchase_df['First Purchase Date'].dt.to_period('M')
        merged_df = pd.merge(first_purchase_df, df[['Customer ID', 'Source']], on='Customer ID', how='left')
        acquisition_trends = merged_df.groupby(['First Purchase Month', 'Source']).size().unstack(fill_value=0)
        insights['acquisition_trends'] = {
            str(month): acquisition_trends.loc[month].to_dict()
            for month in acquisition_trends.index
        }
    else:
        insights['acquisition_trends'] = {}
    # Churn Rate Over Time
    if 'Purchase Date' in df.columns and 'Customer ID' in df.columns:
        df['Purchase Date'] = pd.to_datetime(df['Purchase Date'])
        monthly_activity = df.groupby(pd.Grouper(key='Purchase Date', freq='M'))['Customer ID'].nunique()
        churn_trends_data = {}
        for i in range(len(monthly_activity) - 1):
            start_month = monthly_activity.index[i]
            current_month = monthly_activity.index[i + 1]
            start_month_customers = set(
                df[df['Purchase Date'].dt.to_period('M') == start_month]['Customer ID'].unique())
            current_month_customers = set(
                df[df['Purchase Date'].dt.to_period('M') == current_month]['Customer ID'].unique())
            lost_customers = start_month_customers - current_month_customers
            total_start_customers = len(start_month_customers)
            if total_start_customers > 0:
                churn_rate = (len(lost_customers) / total_start_customers) * 100
                churn_trends_data[str(current_month.to_period('M'))] = round(churn_rate, 2)
            else:
                churn_trends_data[str(current_month.to_period('M'))] = 0.0
        insights['churn_trends'] = churn_trends_data
    else:
        insights['churn_trends'] = {}

    #  State Distribution
    if 'Region' in df.columns:
        state_counts = df['Region'].value_counts().head(5)
        insights['state_distribution'] = {
            'labels': state_counts.index.tolist(),
            'values': state_counts.values.tolist()
        }
    else:
        insights['state_distribution'] = {'labels': [], 'values': []}
    
    # User by Age
    if 'Age' in df.columns:
        age_distribution = {}
        bins = [18, 25, 30, 40, 50, 60, 100]
        labels = ['18-24', '25-29', '30-39', '40-49', '50-59', '60+']
        df['age_group'] = pd.cut(df['Age'], bins=bins, labels=labels, right=False)
        age_group_counts = df['age_group'].value_counts().sort_index()
        insights['age_distribution'] = {
            'labels': age_group_counts.index.tolist(),
            'values': age_group_counts.values.tolist()
        }
    else:
        insights['age_distribution'] = {'labels': [], 'values': []}

    # Customer Engagement
    if 'Website visits' in df.columns and 'Emails opened' in df.columns and 'Social Media Interactions' in df.columns:
        website_visits = df['Website visits'].mean()
        emails_opened = df['Emails opened'].mean()
        social_media_interactions = df['Social Media Interactions'].mean()
        insights['customer_engagement'] = {
            'website_visits': round(website_visits, 2),
            'emails_opened': round(emails_opened, 2),
            'social_media_interactions': round(social_media_interactions, 2)
        }
    else:
        insights['customer_engagement'] = {}
        
    return insights
@app.route('/api/download_customer_insights_pdf', methods=['GET'])
def download_customer_insights_pdf():
    try:
        df = pd.read_sql_table('customer_data', engine)
        insights = calculate_customer_insights(df)
        dashboard_metrics = calculate_general_report_metrics(df, request.args.get('filter', 'monthly'))

        html = render_template('customer_insights_pdf_template.html', insights=insights, metrics=dashboard_metrics)
        pdf = pdfkit.from_string(html, False)

        response = make_response(pdf)
        response.headers['Content-Type'] = 'application/pdf'
        response.headers['Content-Disposition'] = 'attachment; filename=customer_insights_report.pdf'
        return response
    except Exception as e:
        logging.error(f"Error generating PDF: {str(e)}")
        return jsonify({'message': 'Failed to generate PDF'}), 500

@app.route('/customer_insights')
def customer_insights_page():
    return render_template('customer_insights_pdf_template.html')


@app.route('/api/customer_insights_data', methods=['GET'])
def get_customer_insights_data():
    try:
        df = pd.read_sql_table('customer_data', engine)
        insights = calculate_customer_insights(df)
        dashboard_metrics = calculate_dashboard_metrics(df)

        # Handle filter parameter
        filter_type = request.args.get('filter', 'monthly')  # Get filter from query parameters

        # Recalculate monthly sales based on filter
        if 'Purchase Date' in df.columns and 'Total Annual Purchases (in USD)' in df.columns:
            df['Purchase Date'] = pd.to_datetime(df['Purchase Date'])
            if filter_type == 'yearly':
                df_filtered = df[df['Purchase Date'].dt.year == datetime.now().year]
            elif filter_type == 'monthly':
                df_filtered = df[(df['Purchase Date'].dt.year == datetime.now().year) & (df['Purchase Date'].dt.month == datetime.now().month)]
            else:
                df_filtered = df # No filter

            if not df_filtered.empty:
                df_filtered['Month-Year'] = df_filtered['Purchase Date'].dt.strftime('%b %Y')
                monthly_sales_series = df_filtered.groupby('Month-Year')['Total Annual Purchases (in USD)'].sum()
                dashboard_metrics['monthly_sales'] = monthly_sales_series.to_dict()
            else:
                dashboard_metrics['monthly_sales'] = {}
        else:
            dashboard_metrics['monthly_sales'] = {}

        # Calculate metrics for the general report box
        general_metrics = calculate_general_report_metrics(df, filter_type)
        dashboard_metrics.update(general_metrics)

        # Combine the results. Important for passing all data to the template
        combined_data = {
            'insights': insights,
            'dashboard_metrics': dashboard_metrics
        }
        return jsonify(combined_data), 200
    except Exception as e:
        logging.error(f"Error in /api/customer_insights_data: {str(e)}")
        return jsonify({'message': str(e)}), 500

def calculate_general_report_metrics(df, filter_type):
    """Calculates metrics for the general report box."""
    total_revenue = 0
    total_transactions = 0
    total_order_value = 0
    new_users = set()
    cancelled_orders = 0
    monthly_sales = {}

    if not df.empty and 'Purchase Date' in df.columns and 'Total Annual Purchases (in USD)' in df.columns:
        df['Purchase Date'] = pd.to_datetime(df['Purchase Date'])

        for index, customer in df.iterrows():
            join_date = customer['Purchase Date']
            purchase_value = customer['Total Annual Purchases (in USD)']

            if filter_type == 'yearly':
                if join_date.year == datetime.now().year:
                    total_revenue += purchase_value
                    total_transactions += 1
                    total_order_value += purchase_value
                    new_users.add(customer['Customer ID'])

                    # Calculate monthly sales
                    month = join_date.month
                    if month not in monthly_sales:
                        monthly_sales[month] = 0
                    monthly_sales[month] += purchase_value

            elif filter_type == 'monthly':
                if join_date.year == datetime.now().year and join_date.month == datetime.now().month:
                    total_revenue += purchase_value
                    total_transactions += 1
                    total_order_value += purchase_value
                    new_users.add(customer['Customer ID'])
                    month = join_date.month
                    if month not in monthly_sales:
                        monthly_sales[month] = 0
                    monthly_sales[month] += purchase_value

            # Example condition for cancelled orders (adjust as needed)
            if customer.get('Customer Segment') == 'At Risk':
                cancelled_orders += 1

        aov = total_order_value / total_transactions if total_transactions > 0 else 0

        return {
            'total_revenue': total_revenue,
            'total_transactions': total_transactions,
            'aov': aov,
            'new_users': len(new_users),
            'cancelled_orders': cancelled_orders,
            'monthly_sales': monthly_sales
        }
    else:
        return {
            'total_revenue': 0,
            'total_transactions': 0,
            'aov': 0,
            'new_users': 0,
            'cancelled_orders': 0,
            'monthly_sales': {}
        }

@app.route('/api/dashboard_data', methods=['GET'])
def get_dashboard_data():
    try:
        df = pd.read_sql_table('customer_data', engine)
        metrics = calculate_dashboard_metrics(df)
        return jsonify(metrics), 200
    except Exception as e:
        logging.error(f"Error in /api/dashboard_data: {str(e)}")
        return jsonify({'message': str(e)}), 500
    
@app.route('/api/upload_data', methods=['POST'])
def upload_data():
    logging.info("--- /api/upload_data called ---")
    logging.info(f"DB_USER from os.environ: {os.environ.get('DB_USER')}")
    logging.info(f"DB_PASSWORD from os.environ: {os.environ.get('DB_PASSWORD')}")
    logging.info(f"DB_HOST from os.environ: {os.environ.get('DB_HOST')}")
    logging.info(f"DB_NAME from os.environ: {os.environ.get('DB_NAME')}")

    if 'file' not in request.files:
        return jsonify({'message': 'No file part'}), 400
    file = request.files['file']
    if file.filename == '':
        return jsonify({'message': 'No selected file'}), 400
    if not file.filename.lower().endswith('.csv'):
        return jsonify({'message': 'File must be a CSV'}), 400
    try:
        csv_data = file.stream.read().decode("utf-8")
        df = pd.read_csv(StringIO(csv_data))
        df = clean_and_prepare_data(df)

        encoded_password = quote_plus(os.environ.get("DB_PASSWORD"))

        SQLALCHEMY_DATABASE_URI = f'postgresql://{os.environ.get("DB_USER")}:{encoded_password}@{os.environ.get("DB_HOST")}/{os.environ.get("DB_NAME")}'
        engine = create_engine(SQLALCHEMY_DATABASE_URI)

        df.to_sql('customer_data', engine, if_exists='replace', index=False)
        logging.info("File uploaded and data saved")
        return jsonify({'message': 'File uploaded and data saved'}), 200
    except Exception as e:
        logging.error(f"Error uploading data: {str(e)}")
        return jsonify({'message': str(e)}), 500

@app.route('/api/analysis_results', methods=['GET'])
def get_analysis_results():
    try:
        df = pd.read_sql_table('customer_data', engine)
        metrics = calculate_customer_metrics(df)
        return jsonify(metrics), 200
    except Exception as e:
        logging.error(f"Error in /api/analysis_results: {str(e)}") #Add this line
        return jsonify({'message': str(e)}), 500

@app.route('/api/config_test', methods=['GET'])
def config_test():
    return jsonify({
        'DB_USER': app.config['DB_USER'],
        'DB_PASSWORD': app.config['DB_PASSWORD'],
        'DB_HOST': app.config['DB_HOST'],
        'DB_NAME': app.config['DB_NAME']
    })

if __name__ == '__main__':
    app.run(debug=False)







    import React, { useState, useEffect } from 'react';
    import './CustomerInsight.css';
    import Navbar from './Navbar';
    import {
        ShoppingBag,
        Users,
        TrendingUp,
        BarChart,
        PieChart,
        Activity,
        Zap,
        TrendingDown,
        UserPlus,
        Repeat,
        Award,
        Mail,
        ThumbsUp,
        Briefcase,
        MapPin,
        ListChecks
    } from 'lucide-react';
    import {
        Area,
        AreaChart,
        Bar,
        BarChart as ReBarChart,
        CartesianGrid,
        Cell,
        ComposedChart,
        Legend,
        Line,
        LineChart,
        Pie,
        PieChart as RePieChart,
        Radar,
        RadarChart,
        ResponsiveContainer,
        Tooltip,
        XAxis,
        YAxis
    } from 'recharts';
    
    const Button = ({ children, className, ...props }: { children: React.ReactNode; className?: string; [key: string]: any }) => (
        <button className={cn("px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600", className)} {...props}>
            {children}
        </button>
    );
    
    // Utility function (simplified).
    const cn = (...classes: any[]) => classes.filter(Boolean).join(' ');
    
    // Define Card components locally to avoid the missing module issue.
    const Card = ({ children, className, ...props }: { children: React.ReactNode; className?: string; [key: string]: any }) => (
        <div className={cn("rounded-md border shadow-md", className)} {...props}>
            {children}
        </div>
    );
    
    const CardHeader = ({ children, className, ...props }: { children: React.ReactNode; className?: string; [key: string]: any }) => (
        <div className={cn("p-4 border-b", className)} {...props}>
            {children}
        </div>
    );
    
    const CardTitle = ({ children, className, ...props }: { children: React.ReactNode; className?: string; [key: string]: any }) => (
        <h3 className={cn("text-lg font-semibold", className)} {...props}>
            {children}
        </h3>
    );
    
    const CardContent = ({ children, className, ...props }: { children: React.ReactNode; className?: string; [key: string]: any }) => (
        <div className={cn("p-4", className)} {...props}>
            {children}
        </div>
    );
    
    // Mock data for charts and metrics (since the API calls seem to be failing)
    const mockInsights = {
        top_segments_revenue: { 'Segment A': 120000, 'Segment B': 95000, 'Segment C': 78000 },
        acquisition_trends: {
            'Jan': { 'Organic': 50, 'Referral': 20, 'Paid': 30 },
            'Feb': { 'Organic': 60, 'Referral': 25, 'Paid': 35 },
            'Mar': { 'Organic': 70, 'Referral': 30, 'Paid': 40 },
        },
        churn_trends: { 'Jan': 2.5, 'Feb': 3.0, 'Mar': 2.8 },
        state_distribution: { labels: ['NY', 'CA', 'TX', 'FL'], values: [30, 25, 20, 15], top_states_table: [{ state: 'NY', sales: 30 }, { state: 'CA', sales: 25 }, { state: 'TX', sales: 20 }, { state: 'FL', sales: 15 }] },
        age_distribution: { labels: ['18-24', '25-34', '35-44', '45+'], values: [20, 35, 25, 20] },
        customer_engagement: { website_visits: 12500, emails_opened: 8500, social_media_interactions: 5200 },
    };
    
    const mockDashboardMetrics = {
        aov: 150.50,
        revenue_growth: 0.15,
        churn_rate: 0.05,
        clv: 1200,
        new_vs_returning: {
            labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
            new: [200, 250, 300, 280, 320, 350],
            returning: [350, 400, 450, 430, 470, 500],
        },
        top_sources: { labels: ['Organic', 'Referral', 'Paid'], values: [40, 30, 30] },
        customer_lifecycle: { labels: ['Acquisition', 'Engagement', 'Retention', 'Advocacy'], values: [20, 30, 25, 25] },
        hvc_lvc: { data: [{ segment: 'High Value', customers: 150, sales: 30000 }, { segment: 'Low Value', customers: 300, sales: 15000 }] },
        upselling_cross_selling: [{ product1: 'Product A', product2: 'Product B', frequency: 120 }, { product1: 'Product C', product2: 'Product D', frequency: 90 }],
        total_customers: 1500,
        monthly_sales: {
            'Jan': 50000,
            'Feb': 60000,
            'Mar': 75000,
            'Apr': 70000,
            'May': 80000,
            'Jun': 90000,
        },
        stores: [
            { name: 'New York', revenue: 250000 },
            { name: 'California', revenue: 190000 },
            { name: 'Texas', revenue: 150000 },
        ],
    };
    
    
    const CustomerInsight = () => {
        const [insights, setInsights] = useState(mockInsights);
        const [dashboardMetrics, setDashboardMetrics] = useState(mockDashboardMetrics);
        const [loading, setLoading] = useState(false); // Changed to false to use mock data
        const [customerData, setCustomerData] = useState([]);
        const chartColors = [
            '#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8',
            '#a8328e', '#32a852', '#e67e22', '#2980b9', '#f1c40f'
        ];
        const handleDownload = () => {
            // Simulate download by creating a mock PDF.  In a real app, you'd
            // generate this on the server.
            const pdfContent = "Customer Insights Report\n\n" + JSON.stringify(insights, null, 2); // Basic text
            const blob = new Blob([pdfContent], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'customer_insights_report.txt'; // Changed to .txt
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        };
    
        const formatCurrency = (value: number) => {
            return new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: 'USD',
            }).format(value);
        };
    
        useEffect(() => {
            const fetchData = async () => {
                setLoading(true);
                try {
                    await new Promise(resolve => setTimeout(resolve, 1000));
                    setInsights(mockInsights);
                    setDashboardMetrics(mockDashboardMetrics);
    
                } catch (error) {
                    console.error('Error fetching customer insights data:', error);
                    // Handle error (e.g., show error message)
                } finally {
                    setLoading(false);
                }
            };
    
            fetchData();
        }, []);
    
        if (loading) {
            return (
                <div className="loading-indicator">
                    Loading Customer Insights...
                </div>
            );
        }
    
        return (
            <div className="dashboard-page-container bg-gray-100 min-h-screen">
                <Navbar />
                <div className="p-6" style={{ width: '100%' }}>
                    <h1 className="page-title text-3xl font-bold mb-8">Customer Insights</h1>
    
                    <Card className="general-report-box mb-8">
                        <CardHeader>
                            <CardTitle className="report-title text-2xl font-semibold">General Report</CardTitle>
                            <div className="filter-box">
                                <select
                                    className="p-2 border rounded"
                                    onChange={(e) => {
                                        setLoading(true);
                                        window.location.href = `/customer_insights?filter=${e.target.value}`;
                                    }}
                                    defaultValue={new URLSearchParams(window.location.search).get('filter') || 'monthly'}
                                >
                                    <option value="" disabled>Select Filter</option>
                                    <option value="monthly">Monthly</option>
                                    <option value="yearly">Yearly</option>
                                </select>
                            </div>
                        </CardHeader>
                        <CardContent className="report-content">
                            <div className="revenue-section flex items-center gap-4 mb-6">
                                <ShoppingBag className="shopping-bag-icon text-blue-500 w-8 h-8" />
                                <div>
                                    <p className="revenue-amount text-2xl font-bold">{formatCurrency(dashboardMetrics.aov)}</p>
                                    <p className="revenue-description text-gray-600">Average Order Value</p>
                                </div>
                                <Button className="download-report-button ml-auto" onClick={handleDownload}>Download Report</Button>
                            </div>
                            <div className="metrics-section grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                <div className="metric">
                                    <p className="metric-value text-xl font-semibold">{dashboardMetrics.total_customers}</p>
                                    <p className="metric-label text-gray-600">Total Customers</p>
                                </div>
                                <div className="metric">
                                    <p className="metric-value text-xl font-semibold text-green-500">{dashboardMetrics.revenue_growth.toFixed(2)}%</p>
                                    <p className="metric-label text-gray-600">Revenue Growth</p>
                                </div>
                                <div className="metric">
                                    <p className="metric-value text-xl font-semibold text-red-500">{dashboardMetrics.churn_rate.toFixed(2)}%</p>
                                    <p className="metric-label text-gray-600">Churn Rate</p>
                                </div>
                                <div className="metric">
                                    <p className="metric-value text-xl font-semibold">{formatCurrency(dashboardMetrics.clv)}</p>
                                    <p className="metric-label text-gray-600">Customer Lifetime Value</p>
                                </div>
                                {dashboardMetrics.monthly_sales && Object.keys(dashboardMetrics.monthly_sales).length > 0 && (
                                    <div className="metric col-span-full">
                                        <table className="monthly-sales-table">
                                            <thead>
                                                <tr>
                                                    <th>Month</th>
                                                    <th>Sales</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {Object.entries(dashboardMetrics.monthly_sales).map(([month, sales]) => (
                                                    <tr key={month}>
                                                        <td>{month}</td>
                                                        <td>{formatCurrency(sales)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <Card className="visitors-box">
                            <CardHeader>
                                <CardTitle className="report-title text-xl font-semibold">Website Visitors</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <ResponsiveContainer width="100%" height={300}>
                                    <LineChart
                                        data={dashboardMetrics.new_vs_returning.labels.map((label, index) => ({
                                            label,
                                            new: dashboardMetrics.new_vs_returning.new[index] || 0,
                                            returning: dashboardMetrics.new_vs_returning.returning[index] || 0,
                                        }))}
                                        margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis dataKey="label" />
                                        <YAxis />
                                        <Tooltip />
                                        <Legend />
                                        <Line type="monotone" dataKey="new" stroke="#8884d8" name="New Visitors" />
                                        <Line type="monotone" dataKey="returning" stroke="#82ca9d" name="Returning Visitors" />
                                    </LineChart>
                                </ResponsiveContainer>
                                <p className="top-states-info mt-4 text-gray-600">
                                    Top Sources:
                                    {dashboardMetrics.top_sources.labels.map((label, index) => (
                                        <span key={label} className="ml-2">
                                            {label} ({dashboardMetrics.top_sources.values[index]})
                                        </span>
                                    ))}
                                </p>
                            </CardContent>
                        </Card>
    
                        <Card className="user-by-age-box">
                            <CardHeader>
                                <CardTitle className="text-xl font-semibold">Users by Age</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <ResponsiveContainer width="100%" height={300}>
                                    <ReBarChart
                                        data={insights.age_distribution.labels.map((label, index) => ({
                                            label,
                                            value: insights.age_distribution.values[index] || 0,
                                        }))}
                                        margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" />
                                        <XAxis dataKey="label" />
                                        <YAxis />
                                        <Tooltip />
                                        <Legend />
                                        <Bar dataKey="value" fill="#8884d8" />
                                    </ReBarChart>
                                </ResponsiveContainer>
                            </CardContent>
                        </Card>
    
                        <Card className="official-store-box">
                            <CardHeader>
                                <CardTitle className="text-xl font-semibold">Official Store</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="map-placeholder bg-gray-300 h-64 flex items-center justify-center rounded-md mb-4">
                                    {/* Placeholder for a map component */}
                                    <MapPin className="text-gray-500 w-10 h-10" />
                                    <span className="text-gray-500">Map of Store Locations (Interactive Map would go here)</span>
                                </div>
                                <p className="store-info text-gray-700">
                                    Our official stores are located in:
                                    {dashboardMetrics.stores.map((store, index) => (
                                        <span key={index} className="font-medium">
                                            {store.name} (Revenue: {formatCurrency(store.revenue)}){index < dashboardMetrics.stores.length - 1 ? ', ' : ''}
                                        </span>
                                    ))}
                                </p>
                            </CardContent>
                        </Card>
    
                        <Card className="weekly-best-sellers-box">
                            <CardHeader>
                                <CardTitle className="text-xl font-semibold">Weekly Best Sellers</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {dashboardMetrics.upselling_cross_selling.map((item, index) => (
                                        <div key={index} className="engagement-metric flex items-center gap-2 p-2 rounded-md bg-gray-50">
                                            <Zap className="engagement-icon text-yellow-500 w-5 h-5" />
                                            <div>
                                                <span className="engagement-value font-semibold">{item.product1}</span>
                                                <span className="engagement-label text-gray-600"> ({item.frequency} purchases)</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
    
                        <Card className="valuable-insights-box col-span-full">
                            <CardHeader>
                                <CardTitle className="text-xl font-semibold">Valuable Insights</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <div className="insight-section">
                                        <h3 className="insight-title text-lg font-semibold mb-2">Top Performing Customer Segments</h3>
                                        {insights.top_segments_revenue && Object.keys(insights.top_segments_revenue).length > 0 ? (
                                            <ul className="list-disc pl-5">
                                                {Object.entries(insights.top_segments_revenue).map(([segment, revenue]) => (
                                                    <li key={segment} className="text-gray-700">
                                                        <span className="font-medium">{segment}:</span> {formatCurrency(revenue)}
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : (
                                            <p className="text-gray-600">No data available.</p>
                                        )}
                                    </div>
                                    <div className="insight-section">
                                        <h3 className="insight-title text-lg font-semibold mb-2">Customer Acquisition Trends</h3>
                                        {insights.acquisition_trends && Object.keys(insights.acquisition_trends).length > 0 ? (
                                            <ul className="list-disc pl-5">
                                                {Object.entries(insights.acquisition_trends).map(([month, sources]) => (
                                                    <li key={month} className="text-gray-700">
                                                        <span className="font-medium">{month}:</span>
                                                        {Object.entries(sources).map(([source, count]) => (
                                                            <span key={source} className="ml-2">
                                                                {source} (<span className="font-medium">{count}</span>)
                                                            </span>
                                                        ))}
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : (
                                            <p className="text-gray-600">No data available.</p>
                                        )}
                                    </div>
                                    <div className="insight-section">
                                        <h3 className="insight-title text-lg font-semibold mb-2">Churn Rate Over Time</h3>
                                        {insights.churn_trends && Object.keys(insights.churn_trends).length > 0 ? (
                                            <ul className="list-disc pl-5">
                                                {Object.entries(insights.churn_trends).map(([month, rate]) => (
                                                    <li key={month} className="text-gray-700">
                                                        <span className="font-medium">{month}:</span> <span className="font-medium">{rate}</span>%
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : (
                                            <p className="text-gray-600">No data available.</p>
                                        )}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        );
    };
    
    export default CustomerInsight;
    