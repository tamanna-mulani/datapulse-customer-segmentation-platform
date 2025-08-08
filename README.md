# DataPulse – Customer Analytics and Segmentation Platform
A full-stack application for marketing professionals to upload raw customer data, generate actionable insights, and perform automated customer segmentation.

![DataPulse Demo-->] https://www.linkedin.com/posts/tamanna-mulani-b49289323_spent-some-time-building-datapulse-a-customer-activity-7319661521150566400-99-b?utm_source=share&utm_medium=member_android&rcm=ACoAADxBG4kBdRHoKjS2cT1b1dMYJ8APY55dku8

### Key Features
- **Data Ingestion:** Securely upload raw customer data in CSV format.
- **Automated Segmentation:** Implements **K-Means clustering** with **Scikit-learn** to automatically segment customers based on their behavior.
- **Interactive Dashboard:** A **React**-based front-end to visualize customer segments and track key metrics (AOV, CLV, Churn) using **Recharts**.
- **Backend Processing:** A robust **Python/Flask** backend handles data cleaning, preprocessing, and storage in **PostgreSQL**.

### Tech Stack
**Frontend:**
- React
- Recharts
- HTML/CSS

**Backend:**
- Python
- Flask
- Pandas
- Scikit-learn
- PostgreSQL

**Deployment & Version Control:**
- Git & GitHub

### Getting Started

#### Prerequisites
- Python 3.x
- Node.js & npm
- PostgreSQL database
- Git

#### 1. Clone the repository
```bash
git clone [https://github.com/tamanna-mulani/datapulse-customer-segmentation-platform.git](https://github.com/tamanna-mulani/datapulse-customer-segmentation-platform.git)
cd your-repository-name

# Create and activate a virtual environment
python3 -m venv venv
source venv/bin/activate  # On Windows use `venv\Scripts\activate`

# Install dependencies
pip install -r requirements.txt

# Configure your database connection
# Create a `.env` file based on the `.env.example` file and add your PostgreSQL credentials.

# Navigate to the frontend directory
cd frontend-directory

# Install dependencies
npm install

# Run the frontend application
npm start

### Challenges and Learnings
- **Data Preprocessing:** Addressed challenges in handling inconsistent data formats and missing values in raw CSV uploads.
- **UI/UX Presentation:** Focused on designing a clean, intuitive dashboard to present complex segmentation data in a clear and understandable manner.

### Author
- **Tamanna Mulani** - [LinkedIn](http://www.linkedin.com/in/tamanna-mulani-b49289323) | [GitHub](https://github.com/tamanna-mulani)