import MoonlightCafeLogo from "../assets/MoonlightCafeLogo-47d9a8.png"

class Config {
        constructor() {
                // this.backendurl = typeof window !== 'undefined' && window.location.hostname ? `http://${window.location.hostname}:5000/cloudnet/v1/` : "http://192.168.1.4:5000/cloudnet/v1/";
                // this.socketurl = typeof window !== 'undefined' ? `http://${window.location.hostname}:5001` : "http://192.168.1.4:5001";
                this.backendurl = "https://api-cloudnet.onrender.com/cloudnet/v1/";
                this.socketurl = "https://socket-cloudnet-0xky.onrender.com";
                this.accesskey = "Cloud_Net_A4C9D2F1-5F21-A5E7-4C8B-C1D9B6F0A277"
                this.issuer = "web"
                this.upiId = ""
                this.logo = ""
                this.moonlightcafelogo = MoonlightCafeLogo
                this.text = ""
                this.logosquare = ""
                this.pagenotfoundimg = ""
                this.ordernotfoundimg = ""
                this.nodatafoundimg = ""
                this.thankyouimg = ""
                this.googleLogo = ""
                this.icons = {
                        sort: "sync_alt",
                        sort_asc: "arrow_upward",
                        sort_desc: "arrow_downward"
                }
                this.Sevice_type = [
                        { label: "Dine in", value: 1 },
                        { label: "Take Away", value: 2 },
                        // { label: "Reservation", value: 3 },
                ];
                this.Payment_type = [
                        { label: "Cash", value: 1 },
                        { label: "UPI", value: 2 }
                ];
                this.Time_Ranges = [
                        { label: "Today", value: "today" },
                        { label: "Yesterday", value: "yesterday" },
                        { label: "This Week", value: "this_week" },
                        { label: "Last Week", value: "last_week" },
                        { label: "Last 7 Days", value: "last_7_days" },
                        { label: "This Month", value: "this_month" },
                        { label: "Last Month", value: "last_month" },
                        { label: "Last 28 Days", value: "last_28_days" },
                        { label: "This Year", value: "this_year" }
                ];
        }
}

export default Config