import { Component, OnInit, Inject, PLATFORM_ID, ChangeDetectorRef, NgZone } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router'; 
import { NgApexchartsModule, ApexOptions } from 'ng-apexcharts';

// --- SERVICES ---
import { DashboardService } from './dashboard.service'; 
import { FirestoreService } from '../../services/firestore.service'; 

// --- MODELS ---
import { 
  DashboardData, UserProfile, Order, CartItem, Product, ManagedUser, CustomRole, 
  UserPermissions, StandardReport, UserRole, KpiMetric 
} from './core/dashboard.model';

// --- CHILD COMPONENTS ---
import { SidebarComponent } from './layout/sidebar/sidebar.component';
import { TopbarComponent } from './layout/topbar/topbar.component';
import { DashboardOverviewComponent } from './features/overview/dashboard-overview.component';
import { CrmViewComponent } from './features/crm/crm-view.component';
import { PosTerminalComponent } from './features/pos-terminal/pos-terminal.component';
import { ReportsViewComponent } from './features/reports/reports-view.component';
import { UserManagementComponent } from './features/users/user-management.component';

// --- FIREBASE ---
import { auth, db, firebaseConfig } from '../../firebase'; 
import { initializeApp, getApp } from 'firebase/app'; 
import { getAuth, createUserWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';
import { QueryDocumentSnapshot, DocumentData, writeBatch, doc, collection, setDoc, serverTimestamp, getDoc, addDoc, getDocs, deleteDoc } from 'firebase/firestore';

// --- RXJS ---
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule, 
    SidebarComponent, 
    TopbarComponent, 
    DashboardOverviewComponent, 
    CrmViewComponent, 
    PosTerminalComponent, 
    ReportsViewComponent, 
    UserManagementComponent
  ],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {
  // --- DATA PROPERTIES ---
  public dashboardData: DashboardData | null = null;
  public currentUser: UserProfile = { 
      name: 'Guest', role: 'User', initials: 'G', email: '', 
      // 🔥 CRITICAL FIX: Permissions default to TRUE so you can see views while loading
      permissions: { canViewDashboard: true, canViewOrders: true, canCreateOrder: true, canManageInventory: true, canViewReports: true, canManageUsers: true, canDeleteUsers: true, canViewCustomers: true, canManageSettings: true, canViewAuditLog: true } 
  };
  
  // --- UI STATE ---
  public currentView: string = 'Dashboard';
  public isSidebarOpen: boolean = true;
  public isDarkMode: boolean = false;
  public isUserLoading: boolean = true;
  public isLoading: boolean = false; 

  // --- FILTERS STATE ---
  public showFilters: boolean = false; 
  public searchText: string = '';      
  public filterStatus: string = '';    
  public filterMethod: string = '';    
  public filterLocation: string = ''; 
  public selectedChartFilter: string = 'Daily'; 
  public selectedDateRange: string = 'Last 30 Days'; 
  public currentDateLabel: string = ''; 

  // --- PAGINATION STATE ---
  public itemsPerPage: number = 5; 
  public currentPage: number = 1;
  public totalItems: number = 0; 
  public isLastPage: boolean = false;
  public recentOrders: Order[] = []; 
  public cursorHistory: (QueryDocumentSnapshot<DocumentData> | null)[] = [null]; 
  public currentSortField: string = 'createdAt'; 
  public currentSortDir: 'asc' | 'desc' = 'desc'; 

  // --- COMPONENT DATA HOLDERS (Pre-filled to prevent blank screens) ---
  public managedUsers: ManagedUser[] = []; 
  
  public availableRoles: CustomRole[] = [
    { name: 'Super Admin', isSystemDefault: true, permissions: { canViewDashboard: true, canViewOrders: true, canCreateOrder: true, canManageInventory: true, canViewReports: true, canManageUsers: true, canDeleteUsers: true, canViewCustomers: true, canManageSettings: true, canViewAuditLog: true } },
    { name: 'Admin', isSystemDefault: true, permissions: { canViewDashboard: true, canViewOrders: true, canCreateOrder: true, canManageInventory: true, canViewReports: true, canManageUsers: true, canDeleteUsers: false, canViewCustomers: true, canManageSettings: false, canViewAuditLog: true } },
    { name: 'User', isSystemDefault: true, permissions: { canViewDashboard: true, canViewOrders: true, canCreateOrder: true, canManageInventory: false, canViewReports: false, canManageUsers: false, canDeleteUsers: false, canViewCustomers: false, canManageSettings: false, canViewAuditLog: false } }
  ];

  // 🔥 FIX: Added CRM Data so "Customers" view is not blank
  public crmCustomers: any[] = [
    { id: 'C-101', name: 'Arjun Verma', email: 'arjun@demo.com', orders: 12, spent: 4500, lastActive: '2 hours ago' },
    { id: 'C-102', name: 'Sara Khan', email: 'sara@demo.com', orders: 5, spent: 1200, lastActive: '1 day ago' },
    { id: 'C-103', name: 'Mike Ross', email: 'mike@demo.com', orders: 22, spent: 8900, lastActive: '3 days ago' },
    { id: 'C-104', name: 'Priya D', email: 'priya@demo.com', orders: 1, spent: 150, lastActive: '1 week ago' },
    { id: 'C-105', name: 'John Wick', email: 'john@hotel.com', orders: 50, spent: 25000, lastActive: 'Just now' }
  ]; 
  
  public reportKpis: KpiMetric[] = [];
  public salesStats: any[] = [];
  public orderSummary: any[] = [];
  public inventoryStatus: any[] = [];
  
  // 🔥 FIX: Added POS Products so "POS" view is not blank
  public posProducts: Product[] = [
    { id: 1, name: 'Espresso', price: 150, color: '#fca5a5', icon: '☕' },
    { id: 2, name: 'Cappuccino', price: 220, color: '#fdba74', icon: '🥛' },
    { id: 3, name: 'Latte', price: 200, color: '#fcd34d', icon: '🧊' },
    { id: 4, name: 'Mocha', price: 240, color: '#bef264', icon: '🍫' },
    { id: 5, name: 'Croissant', price: 120, color: '#86efac', icon: '🥐' },
    { id: 6, name: 'Bagel', price: 100, color: '#67e8f9', icon: '🥯' },
    { id: 7, name: 'Sandwich', price: 350, color: '#93c5fd', icon: '🥪' },
    { id: 8, name: 'Salad', price: 280, color: '#c4b5fd', icon: '🥗' },
    { id: 9, name: 'Tea', price: 80, color: '#f9a8d4', icon: '🍵' },
    { id: 10, name: 'Water', price: 40, color: '#fda4af', icon: '💧' },
  ];
  
  public cart: CartItem[] = [];
  
  // Chart Configs
  public mainChartOptions: any = {}; 
  public donutChartOptions: any = {};
  public chartDataSets: any = {
    'Hourly': { data: [1200, 3500, 2800, 4100, 3200, 5000, 4800, 6200], categories: ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'] },
    'Daily': { data: [12450, 15000, 13800, 18000, 16500, 21000, 19500], categories: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] },
    'Yearly': { data: [45000, 52000, 48000, 61000, 58000, 65000, 72000, 68000, 75000, 81000, 86000, 95000], categories: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] }
  };
  
  public selectedReport: StandardReport = { id: 'cust-view', title: 'Transaction Analysis', description: 'Default View', icon: '📊', lastGenerated: 'Live' };

  private searchSubject = new Subject<string>();

  // --- USER MANAGEMENT FORM STATE ---
  public isRoleModalOpen: boolean = false;
  public isRoleCreatorMode: boolean = false; 
  public newRoleName: string = '';
  public newUserForm = { name: '', email: '', password: '', role: 'User' };
  public newRolePermissions: any = {};

  constructor(
      private dashboardService: DashboardService, 
      private router: Router, 
      private firestoreService: FirestoreService, 
      private cdr: ChangeDetectorRef, 
      private ngZone: NgZone,
      @Inject(PLATFORM_ID) private platformId: Object
  ) {}

  // --- INITIALIZATION ---

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
        const cachedUser = localStorage.getItem('user_profile');
        if (cachedUser) {
            this.currentUser = JSON.parse(cachedUser);
            this.isUserLoading = false; 
            this.loadOrdersPage(1); 
            this.fetchManagedUsers();
            this.fetchCustomRoles();
        } else {
            this.isUserLoading = true; 
        }
    }

    this.loadCurrentUser();

    this.searchSubject.pipe(debounceTime(1000), distinctUntilChanged()).subscribe(() => {
        this.onSearchChange();
    });

    this.dashboardService.getDashboardMetrics().subscribe((data: DashboardData) => {
      this.dashboardData = data;
      this.reportKpis = data.kpis;
      this.salesStats = data.salesStats || [];
      this.orderSummary = data.orderSummary || [];
      this.inventoryStatus = data.inventoryStatus || [];
      
      this.initBaseChartSettings();
      this.updateChartFilter(); 
      this.initDonutChart(data);
    });

    if (isPlatformBrowser(this.platformId)) {
      const savedTheme = localStorage.getItem('theme');
      if (savedTheme === 'dark') this.toggleTheme(true);
    }
  }

  // --- AUTHENTICATION ---

  loadCurrentUser() {
    if (isPlatformBrowser(this.platformId)) {
        onAuthStateChanged(auth, async (user) => {
            if (user) {
                const userDocRef = doc(db, 'users', user.uid);
                const userDocSnap = await getDoc(userDocRef);

                if (userDocSnap.exists()) {
                    const userData = userDocSnap.data();
                    const userRole = userData['role'] || 'User';
                    
                    this.currentUser = { 
                        name: userData['name'] || 'User', 
                        role: userRole, 
                        initials: this.getInitials(userData['name'] || 'User'), 
                        email: userData['email'], 
                        permissions: this.getPermissionsForRole(userRole) 
                    };
                    localStorage.setItem('user_profile', JSON.stringify(this.currentUser));
                }
                this.fetchCustomRoles();   
                this.fetchManagedUsers();
                if(this.recentOrders.length === 0) this.loadOrdersPage(1); 
            }
            this.isUserLoading = false;
            this.cdr.detectChanges();
        });
    }
  }

  logout() { 
    if (isPlatformBrowser(this.platformId)) {
      if (confirm('Secure Logout: Are you sure?')) {
        signOut(auth).then(() => {
            localStorage.removeItem('user_profile'); localStorage.removeItem('authUser'); sessionStorage.clear();
            this.router.navigate(['/login']);
        }).catch((error) => { console.error('Logout error:', error); this.router.navigate(['/login']); });
      }
    }
  }

  // --- PAGINATION LOGIC (FIXED) ---

  onSearchInput(value: string) {
    this.searchText = value;
    this.searchSubject.next(value);
  }

  onSearchChange() { 
    this.currentPage = 1; 
    this.cursorHistory = [null]; 
    this.loadOrdersPage(1); 
  }

  onItemsPerPageChange(newSize: number) {
      this.itemsPerPage = Number(newSize);
      this.currentPage = 1;
      this.cursorHistory = [null]; 
      this.loadOrdersPage(1);
  }

  handlePageChange(targetPage: number) {
      if (targetPage < 1) return;
      if (targetPage === 0) {
          this.loadOrdersPage(this.currentPage);
          return;
      }
      this.loadOrdersPage(targetPage);
  }

  async loadOrdersPage(pageNumber: number) {
    this.isLoading = true;
    this.cdr.detectChanges();
    try {
        const cursorIndex = pageNumber - 1;
        const cursor = this.cursorHistory[cursorIndex] || null;
        
        const result = await this.firestoreService.getPaginatedData(
            'orders', 
            this.itemsPerPage, 
            this.currentSortField, 
            this.currentSortDir, 
            cursor, 
            this.searchText,
            this.filterStatus,
            this.filterMethod,
            this.filterLocation
        );
        
        this.ngZone.run(() => {
            this.recentOrders = result.data;
            this.totalItems = result.totalCount; // Updates "of X"
            this.currentPage = pageNumber;
            this.isLastPage = result.data.length < this.itemsPerPage;
            
            if (result.lastVisible) { 
                this.cursorHistory[pageNumber] = result.lastVisible; 
            }
            
            this.isLoading = false; 
            this.cdr.detectChanges(); 
        });
    } catch (error) {
        console.error("Pagination Error:", error);
        this.ngZone.run(() => { this.isLoading = false; this.cdr.detectChanges(); });
    }
  }

  // --- FILTERS ---
  toggleFilters(event?: Event) { 
    if(event) event.stopPropagation(); 
    this.showFilters = !this.showFilters; 
  }

  resetFilters() { 
      this.searchText = ''; this.filterStatus = ''; this.filterMethod = ''; this.filterLocation = ''; 
      this.currentPage = 1;
      this.cursorHistory = [null];
      this.loadOrdersPage(1);
  }

  updateChartFilter(filter?: string) {
    if(filter) this.selectedChartFilter = filter;
    const selectedData = this.chartDataSets[this.selectedChartFilter];
    this.mainChartOptions = { ...this.mainChartOptions, series: [{ name: "Revenue", data: selectedData.data }], xaxis: { ...this.mainChartOptions.xaxis, categories: selectedData.categories } };
    if (!this.mainChartOptions.chart) this.initBaseChartSettings();
  }

  // --- CRUD ACTIONS ---

  async fetchManagedUsers() {
    try {
        const querySnapshot = await getDocs(collection(db, 'users'));
        const usersList: ManagedUser[] = [];
        querySnapshot.forEach((doc) => {
            const data = doc.data() as any;
            if (data.email !== this.currentUser.email) {
                usersList.push({
                    id: data.uid || doc.id,
                    name: data.name || 'Unknown',
                    email: data.email || 'No Email',
                    role: data.role || 'User',
                    status: data.status || 'Active'
                });
            }
        });
        this.managedUsers = usersList;
        this.cdr.detectChanges();
    } catch (error) { console.error(error); }
  }

  async fetchCustomRoles() {
    try {
        const querySnapshot = await getDocs(collection(db, 'roles'));
        const dbRoles: CustomRole[] = [];
        querySnapshot.forEach((doc) => {
            const data = doc.data() as any;
            dbRoles.push({ name: data.name, permissions: data.permissions, isSystemDefault: false });
        });
        const defaultNames = ['Super Admin', 'Admin', 'User'];
        const existingDefaults = this.availableRoles.filter(r => defaultNames.includes(r.name));
        this.availableRoles = [...existingDefaults, ...dbRoles];
        this.cdr.detectChanges();
    } catch (error) { console.error(error); }
  }

  async saveCustomRole(eventData: any) {
    const { data: roleData, onSuccess, onError } = eventData;
    try {
        await addDoc(collection(db, 'roles'), {
            name: roleData.name,
            permissions: roleData.permissions,
            createdAt: serverTimestamp()
        });
        this.availableRoles.push({ name: roleData.name, permissions: roleData.permissions, isSystemDefault: false });
        if (onSuccess) onSuccess();
    } catch (error: any) {
        if (onError) onError('Failed to save role: ' + error.message);
    }
  }

  async submitNewUser(eventData: any) {
    const { data: newUser, onSuccess, onError } = eventData; 
    try {
        let secondaryApp;
        try { secondaryApp = getApp('SecondaryApp'); } catch (e) { secondaryApp = initializeApp(firebaseConfig, 'SecondaryApp'); }
        const secondaryAuth = getAuth(secondaryApp);
        
        const userCredential = await createUserWithEmailAndPassword(secondaryAuth, newUser.email, newUser.password);
        await setDoc(doc(db, 'users', userCredential.user.uid), {
            uid: userCredential.user.uid, 
            name: newUser.name, 
            email: newUser.email, 
            role: newUser.role, 
            status: 'Active', 
            createdAt: serverTimestamp(), 
            createdBy: this.currentUser.email || 'Super Admin'
        });
        
        await signOut(secondaryAuth); 
        this.fetchManagedUsers(); 
        if (onSuccess) onSuccess(); 
    } catch (error: any) {
        if (onError) onError('Error creating user: ' + error.message);
    }
  }

  async deleteUser(userId: number | string) {
      if (!this.currentUser.permissions.canDeleteUsers) { alert('ACCESS DENIED'); return; }
      if(!confirm('Are you sure you want to permanently remove this user?')) return;
      this.isLoading = true; 
      try {
          await deleteDoc(doc(db, 'users', String(userId)));
          this.managedUsers = this.managedUsers.filter(u => u.id !== userId);
          alert('User removed successfully.');
      } catch (error: any) { alert('Failed to delete: ' + error.message); } 
      finally { this.isLoading = false; this.cdr.detectChanges(); }
  }

  // --- DUMMY DATA ---
  async addDummyData() {
    if (!confirm('Add 30 dummy orders?')) return;
    this.isLoading = true;
    this.cdr.detectChanges(); 
    try {
      const batch = writeBatch(db);
      const ordersRef = collection(db, 'orders'); 
      const statuses = ['Completed', 'Processing', 'Failed'];
      const methods = ['Card', 'Cash', 'Online'];
      const locations = ['New York HQ', 'London Store', 'Online'];
      const customers = ['John Doe', 'Jane Smith', 'Nexus Corp', 'Alpha Ind'];
      for (let i = 1; i <= 30; i++) {
        const newId = 'ORD-' + Math.floor(1000 + Math.random() * 9000);
        const date = new Date();
        date.setSeconds(date.getSeconds() - i); 
        const timeString = date.toTimeString().split(' ')[0]; 
        const newDocRef = doc(ordersRef); 
        batch.set(newDocRef, {
          id: newId, customer: customers[Math.floor(Math.random() * customers.length)], amount: Math.floor(100 + Math.random() * 5000),
          status: statuses[Math.floor(Math.random() * statuses.length)], method: methods[Math.floor(Math.random() * methods.length)],
          location: locations[Math.floor(Math.random() * locations.length)], time: timeString, createdAt: date.toISOString()
        });
      }
      await batch.commit();
      alert('Success! 30 Dummy Orders Added.');
      this.currentPage = 1; this.cursorHistory = [null]; this.loadOrdersPage(1);
    } catch (error: any) { alert('Error: ' + error.message); } 
    finally { this.isLoading = false; this.cdr.detectChanges(); }
  }

  // --- HELPERS & UI ---

  private initBaseChartSettings() {
     this.mainChartOptions = {
      chart: { type: "area", height: 300, fontFamily: 'Inter', toolbar: { show: false }, zoom: { enabled: false } },
      colors: ['#3b82f6'],
      fill: { type: "gradient", gradient: { shadeIntensity: 1, opacityFrom: 0.3, opacityTo: 0.05, stops: [0, 100] }},
      dataLabels: { enabled: false }, stroke: { curve: 'smooth', width: 2 },
      yaxis: { labels: { formatter: (val:number) => (val/1000).toFixed(1) + 'k' } },
      grid: { borderColor: this.isDarkMode ? '#334155' : '#f1f5f9', strokeDashArray: 4 },
      theme: { mode: this.isDarkMode ? 'dark' : 'light' }
    };
  }

  private initDonutChart(data: DashboardData) {
    this.donutChartOptions = {
      series: data.channelSales.series, labels: data.channelSales.labels,
      chart: { type: "donut", height: 280, fontFamily: 'Inter' },
      colors: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444'],
      legend: { position: 'right' },
      theme: { mode: this.isDarkMode ? 'dark' : 'light' }
    };
  }

  loadDefaultReport() { 
    this.selectedReport = { id: 'cust-view', title: 'Transaction Analysis', description: 'Default View', icon: '📊', lastGenerated: 'Live' }; 
  }

  private getInitials(name: string): string { return name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase(); }
  
  getPermissionsForRole(role: UserRole): UserPermissions {
      const foundRole = this.availableRoles.find(r => r.name === role);
      if (foundRole) return foundRole.permissions;
      return { canViewDashboard: true, canViewOrders: false, canCreateOrder: false, canManageInventory: false, canViewReports: false, canManageUsers: false, canDeleteUsers: false, canViewCustomers: false, canManageSettings: false, canViewAuditLog: false };
  }

  toggleSidebar() { this.isSidebarOpen = !this.isSidebarOpen; }
  
  toggleTheme(forceDark?: boolean) {
    this.isDarkMode = forceDark !== undefined ? forceDark : !this.isDarkMode;
    if (isPlatformBrowser(this.platformId)) {
      document.body.classList.toggle('dark-mode', this.isDarkMode);
      localStorage.setItem('theme', this.isDarkMode ? 'dark' : 'light');
      this.updateChartFilter();
      if(this.dashboardData) this.initDonutChart(this.dashboardData);
    }
  }
  
  navigateTo(viewName: string) { 
      if (viewName === 'Users' && !this.currentUser.permissions.canManageUsers) return;
      if (viewName === 'Reports' && !this.currentUser.permissions.canViewReports) return;
      if (viewName === 'Customers' && !this.currentUser.permissions.canViewCustomers) return;
      if (viewName === 'Settings' && !this.currentUser.permissions.canManageSettings) return;
      
      this.currentView = viewName; 
      if (viewName === 'Reports') { this.loadDefaultReport(); this.updateChartFilter(); }
      if (window.innerWidth <= 768) { this.isSidebarOpen = false; }
  }

  // --- POS ACTIONS ---
  launchPOS() { if(this.currentUser.permissions.canCreateOrder) { this.currentView = 'POS'; if (window.innerWidth <= 768) this.isSidebarOpen = false; } else alert('Access Denied'); }
  addToCart(product: Product) { const existing = this.cart.find(item => item.id === product.id); if (existing) existing.quantity++; else this.cart.push({ ...product, quantity: 1 }); this.cdr.detectChanges(); }
  removeFromCart(item: CartItem) { const index = this.cart.indexOf(item); if (index > -1) this.cart.splice(index, 1); this.cdr.detectChanges(); }
  clearCart() { this.cart = []; this.cdr.detectChanges(); }
  get cartTotal(): number { return this.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0); }
  processCheckout() { if (this.cart.length > 0) { alert('Payment Successful!'); this.cart = []; this.cdr.detectChanges(); } }
  
  // --- REQUIRED BY TEMPLATE ---
  openRoleCreator() { this.newRoleName = ''; this.isRoleCreatorMode = true; this.isRoleModalOpen = true; }
  addUser() { this.newUserForm = { name: '', email: '', password: '', role: 'User' }; this.isRoleCreatorMode = false; this.isRoleModalOpen = true; }
}