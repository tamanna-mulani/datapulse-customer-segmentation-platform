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
from itertools import combinations
from segmentation_logic import perform_segmentation
import base64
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
MANUAL_COORDINATES = {
    # Using lowercase keys for easier matching after standardizing
    'kolkata': {'lat': 22.5726, 'lng': 88.3639},
    'delhi': {'lat': 28.7041, 'lng': 77.1025},
    'mumbai': {'lat': 19.0760, 'lng': 72.8777},
    'bengaluru': {'lat': 12.9716, 'lng': 77.5946},
    'ahmedabad': {'lat': 23.0225, 'lng': 72.5714},
    'pune': {'lat': 18.5204, 'lng': 73.8567},
    'hyderabad': {'lat': 17.3850, 'lng': 78.4867},
    'chennai': {'lat': 13.0827, 'lng': 80.2707},
    # Add other locations...
    # Handle cases where location might be missing or empty string in data
    '': {'lat': 0, 'lng': 0}, # Default for empty/missing, map won't show these
    '0': {'lat': 0, 'lng': 0},
    'nan': {'lat': 0, 'lng': 0},
}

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
def get_data_from_db(table_name='customer_data'):
    """Helper function to fetch data, returning an empty DataFrame on error."""
    if not engine:
        logging.error("Cannot fetch data: Database engine not initialized.")
        return pd.DataFrame()
    try:
        df = pd.read_sql_table(table_name, engine)
        logging.info(f"Successfully fetched data from '{table_name}', Shape: {df.shape}")
        return df
    except ValueError as ve:
        # This often means the table doesn't exist yet
        logging.warning(f"Table '{table_name}' likely does not exist yet or error reading: {ve}")
        return pd.DataFrame()
    except Exception as e:
        logging.error(f"Error fetching data from table '{table_name}': {str(e)}", exc_info=True)
        return pd.DataFrame()

@app.route('/api/segmentation_data', methods=['GET'])
def get_segmentation_data():
    """Endpoint for fetching customer segmentation results."""
    logging.info("--- /api/segmentation_data called ---")
    try:
        # Get desired number of clusters from request, default to 5
        k = request.args.get('k', default=5, type=int)
        if k < 2: # Ensure k is at least 2
             logging.warning(f"Requested k={k} is less than 2. Using k=2.")
             k = 2
        # Add an upper limit? e.g., if k > 15: k = 15

        logging.info(f"Requesting segmentation with k={k}")

        # 1. Fetch and Clean Data
        df = get_data_from_db()
        if df.empty:
            logging.warning("No data in database for segmentation.")
            # Return empty structure or error? Returning empty for now
            return jsonify({
                'kpi_data': {'total_customers': 0, 'k_used': k, 'silhouette_score': None},
                'segment_distribution': {'labels': [], 'values': [], 'percentages': []},
                'scatter_data': [],
                'segment_profiles': []
            }), 200 # Or 404 if no data?

        df_cleaned = clean_and_prepare_data(df.copy())
        if df_cleaned.empty:
             logging.warning("Data is empty after cleaning. Cannot perform segmentation.")
             # Return empty structure
             return jsonify({ 'kpi_data': {'total_customers': 0, 'k_used': k, 'silhouette_score': None}, 'segment_distribution': {'labels': [], 'values': [], 'percentages': []}, 'scatter_data': [], 'segment_profiles': [] }), 200

        # 2. Perform Segmentation using imported logic
        segmentation_results = perform_segmentation(df_cleaned, k)

        if segmentation_results is None:
            # Handle case where segmentation failed internally
            return jsonify({"message": f"Segmentation calculation failed for k={k}. Check logs."}), 500

        # 3. Return the results (structure defined within perform_segmentation)
        logging.info("Segmentation successful. Returning results.")
        return jsonify(segmentation_results), 200

    except Exception as e:
        logging.error(f"Error in /api/segmentation_data: {str(e)}", exc_info=True)
        print("!!! EXCEPTION CAUGHT IN /api/segmentation_data !!!")
        print(traceback.format_exc())
        return jsonify({'message': f'Server error during segmentation: {str(e)}'}), 500

def calculate_store_bar_chart_data(df):
    """Calculates store revenue for the bar chart."""
    logging.info("--- calculate_store_bar_chart_data called ---")
    stores_data = [] # Default empty list
    required_cols = ['Store Location', 'Total Annual Purchases (in USD)']

    if df.empty or not all(col in df.columns for col in required_cols):
        logging.warning(f"Missing required columns or empty DataFrame for store bar chart data. Required: {required_cols}")
        return stores_data

    df_stores = df.copy()
    df_stores['Store Location'] = df_stores['Store Location'].astype(str).str.lower().str.strip()
    df_stores['Total Annual Purchases (in USD)'] = pd.to_numeric(df_stores['Total Annual Purchases (in USD)'], errors='coerce').fillna(0)

    valid_locations_mask = df_stores['Store Location'].notna() & ~df_stores['Store Location'].isin(['0', 'nan', ''])
    if not valid_locations_mask.any():
         logging.warning("No valid store locations found after filtering for bar chart data.")
         return stores_data

    store_revenue = df_stores[valid_locations_mask].groupby('Store Location')['Total Annual Purchases (in USD)'].sum()

    if store_revenue.empty:
        logging.warning("Store revenue grouping resulted in empty Series for bar chart data.")
        return stores_data

    store_revenue = store_revenue.sort_values(ascending=False)

    print("\n--- Processing Store Locations for Bar Chart (in calculate_store_bar_chart_data) ---")
    for loc, rev in store_revenue.items():
        # Check if the location name itself is valid before adding
        # (Redundant check as already filtered, but safe)
        if pd.notna(loc) and loc not in ['0', 'nan', '']:
            print(f"  Adding store: '{loc.title()}', Revenue: {rev}")
            stores_data.append({
                'name': loc.title(), # Use title case for display name
                'revenue': rev
            })
        else:
             print(f"  -> Skipping store '{loc}' (Invalid location name)") # Should not happen if mask worked

    # No coordinate lookup needed for bar chart
    # Sort by revenue descending before assigning
    stores_data = sorted(stores_data, key=lambda x: x['revenue'], reverse=True)
    print(f"--- Finished Processing Stores for bar chart. Final list count: {len(stores_data)}")
    logging.info(f"calculate_store_bar_chart_data: {len(stores_data)} stores found.")
    return stores_data

@app.route('/customer_insights')
def customer_insights_page():
    return render_template('customer_insights_pdf_template.html')


@app.route('/api/customer_insights_data', methods=['GET'])
def get_customer_insights_data():
    """Endpoint specifically for the Customer Insights page."""
    logging.info("--- /api/customer_insights_data called (START) ---")
    try:
        # 1. Fetch and Clean Data
        df = get_data_from_db()
        if df.empty:
            logging.warning("No data found in database. Returning empty structure for insights page.")
            # Return default empty structure matching frontend expectations
            return jsonify({
                'insights': {}, # calculate_customer_insights(df) will return defaults
                'dashboard_metrics': { 'stores': [], 'aov': 0, 'total_customers': 0, 'revenue_growth': 0, 'churn_rate': 0, 'clv': 0, 'new_vs_returning': {'labels': [], 'new': [], 'returning': []}, 'top_sources': {'labels': [], 'values': []}, 'upselling_cross_selling': [], 'monthly_sales': {} }
            }), 200

        logging.info("Starting data cleaning for insights page API...")
        df_cleaned = clean_and_prepare_data(df.copy())
        logging.info("Finished data cleaning for insights page API.")
        logging.info(f"Columns available after cleaning: {df_cleaned.columns.tolist()}")

        # 2. Calculate Page-Specific Insights using existing function
        logging.info("Calculating specific insights (using calculate_customer_insights)...")
        page_insights = calculate_customer_insights(df_cleaned) # This calculates age, segments, region dist, etc.

        # 3. Calculate Store Bar Chart Data using the NEW function
        logging.info("Calculating store bar chart data...")
        store_bar_chart_data = calculate_store_bar_chart_data(df_cleaned) # Call separate function

        # 4. Calculate other "dashboard_metrics" needed JUST for this page's frontend component
        logging.info("Calculating specific metrics needed for Customer Insights page UI...")
        page_dashboard_metrics = {
            'aov': 0.0, 'revenue_growth': 0.0, 'churn_rate': 0.0, 'clv': 0.0,
            'new_vs_returning': {'labels': [], 'new': [], 'returning': []},
            'top_sources': {'labels': [], 'values': []},
            'upselling_cross_selling': [],
            'total_customers': 0, 'monthly_sales': {},
            'stores': store_bar_chart_data # Use bar chart data here
        }

        # --- Perform Calculations Needed by Frontend ---
        # Prepare df_dated for time-based calculations
        df_dated = pd.DataFrame()
        if 'Purchase Date' in df_cleaned.columns and pd.api.types.is_datetime64_any_dtype(df_cleaned['Purchase Date']):
            df_dated = df_cleaned.dropna(subset=['Purchase Date']).copy()
            if not df_dated.empty: df_dated['Month'] = df_dated['Purchase Date'].dt.to_period('M')

        # KPIs
        page_dashboard_metrics['total_customers'] = df_cleaned['Customer ID'].nunique() if 'Customer ID' in df_cleaned.columns else 0
        total_revenue = df_cleaned['Total Annual Purchases (in USD)'].sum() if 'Total Annual Purchases (in USD)' in df_cleaned.columns else 0
        estimated_orders = (df_cleaned['Purchase Frequency (per month)'] * 12).sum() if 'Purchase Frequency (per month)' in df_cleaned.columns and df_cleaned['Purchase Frequency (per month)'].sum() > 0 else len(df_cleaned)
        if estimated_orders > 0 : page_dashboard_metrics['aov'] = round(total_revenue / estimated_orders, 2)

        if not df_dated.empty and 'Total Annual Purchases (in USD)' in df_dated.columns:
            monthly_revenue = df_dated.groupby('Month')['Total Annual Purchases (in USD)'].sum().sort_index()
            if len(monthly_revenue) >= 2:
                rev_curr, rev_prev = monthly_revenue.iloc[-1], monthly_revenue.iloc[-2]
                if rev_prev != 0: page_dashboard_metrics['revenue_growth'] = round(((rev_curr - rev_prev) / rev_prev) * 100, 1)
            monthly_revenue.index = monthly_revenue.index.strftime('%b %Y')
            page_dashboard_metrics['monthly_sales'] = {str(k): v for k, v in monthly_revenue.to_dict().items()}

        if not df_dated.empty and 'Customer ID' in df_dated.columns and len(df_dated['Month'].unique()) >= 2:
            monthly_activity = df_dated.groupby('Month')['Customer ID'].unique().sort_index()
            start_cust, current_cust = set(monthly_activity.iloc[-2]), set(monthly_activity.iloc[-1])
            lost_cust = start_cust - current_cust
            if len(start_cust) > 0: page_dashboard_metrics['churn_rate'] = round((len(lost_cust) / len(start_cust)) * 100, 1)

        if page_dashboard_metrics['aov'] > 0 and 'Purchase Frequency (per month)' in df_cleaned.columns:
            avg_freq = df_cleaned['Purchase Frequency (per month)'].mean() if not df_cleaned['Purchase Frequency (per month)'].empty else 0
            freq_yr = avg_freq * 12
            churn_yr = 1 - ((1 - (page_dashboard_metrics['churn_rate'] / 100)) ** 12) if page_dashboard_metrics['churn_rate'] > 0 else 0
            lifespan = (1 / churn_yr) if churn_yr > 0 and churn_yr < 1 else 3
            page_dashboard_metrics['clv'] = round(page_dashboard_metrics['aov'] * freq_yr * lifespan, 0)

        if not df_dated.empty and 'Customer ID' in df_cleaned.columns:
             first_purchase_month = df_dated.groupby('Customer ID')['Month'].min()
             if not first_purchase_month.empty:
                 df_dated['First Purchase Month'] = df_dated['Customer ID'].map(first_purchase_month)
                 df_dated['is_new'] = df_dated['Month'] == df_dated['First Purchase Month']
                 monthly_new_returning = df_dated.groupby(['Month', 'is_new'])['Customer ID'].nunique().unstack(fill_value=0).sort_index()
                 if True not in monthly_new_returning.columns: monthly_new_returning[True] = 0
                 if False not in monthly_new_returning.columns: monthly_new_returning[False] = 0
                 monthly_new_returning.index = monthly_new_returning.index.strftime('%b %Y')
                 page_dashboard_metrics['new_vs_returning']['labels'] = monthly_new_returning.index.tolist()
                 page_dashboard_metrics['new_vs_returning']['new'] = monthly_new_returning[True].tolist()
                 page_dashboard_metrics['new_vs_returning']['returning'] = monthly_new_returning[False].tolist()

        if 'Source' in df_cleaned.columns:
            source_counts = df_cleaned['Source'][df_cleaned['Source'] != ''].value_counts()
            page_dashboard_metrics['top_sources']['labels'] = source_counts.index.astype(str).tolist()
            page_dashboard_metrics['top_sources']['values'] = source_counts.values.tolist()

        if 'Product Category Preference' in df_cleaned.columns and 'Customer ID' in df_cleaned.columns:
            df_cleaned['Product Category Preference'] = df_cleaned['Product Category Preference'].astype(str)
            valid_prefs = df_cleaned[df_cleaned['Product Category Preference'] != '']
            customer_categories = valid_prefs.groupby('Customer ID')['Product Category Preference'].unique()
            multi_category_customers = customer_categories[customer_categories.apply(len) > 1]
            pair_counts = {}
            for categories in multi_category_customers:
                 if len(categories) >= 2:
                     for pair in combinations(sorted(categories), 2): pair_counts[pair] = pair_counts.get(pair, 0) + 1
            top_pairs = sorted(pair_counts.items(), key=lambda item: item[1], reverse=True)[:5]
            page_dashboard_metrics['upselling_cross_selling'] = [{'product1': p1, 'product2': p2, 'frequency': freq} for (p1, p2), freq in top_pairs]

        # 5. Assemble Final Response
        combined_data = {
            'insights': page_insights,
            'dashboard_metrics': page_dashboard_metrics # Includes stores + other metrics calculated above
        }

        logging.info("--- /api/customer_insights_data successfully processed (END) ---")
        return jsonify(combined_data), 200

    except Exception as e:
        logging.error(f"Error processing /api/customer_insights_data: {str(e)}", exc_info=True)
        print("!!! EXCEPTION CAUGHT IN /api/customer_insights_data !!!"); print(f"Error Type: {type(e).__name__}"); print(f"Error Args: {e.args}"); print("--- Traceback ---"); print(traceback.format_exc()); print("--- End Traceback ---")
        return jsonify({'message': f'Server error occurred while processing insights page data: {str(e)}'}), 500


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
    app.run(debug=True) 