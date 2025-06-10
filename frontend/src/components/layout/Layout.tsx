import React, { useState } from 'react';
import {
  Box,
  Toolbar,
  useTheme,
} from '@mui/material';
import Navigation from './Navigation.tsx';
import Sidebar from './Sidebar.tsx';
import NotificationManager from '../common/NotificationManager.tsx';
import ErrorBoundary from '../common/ErrorBoundary.tsx';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const theme = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  return (
    <ErrorBoundary>
      <Box sx={{ display: 'flex' }}>
        {/* Navigation Bar */}
        <Navigation onDrawerToggle={handleDrawerToggle} />
        
        {/* Sidebar */}
        <Sidebar 
          mobileOpen={mobileOpen} 
          onDrawerToggle={handleDrawerToggle} 
        />
        
        {/* Main Content */}
        <Box
          component="main"
          sx={{
            flexGrow: 1,
            p: 3,
            width: { md: `calc(100% - 240px)` },
            minHeight: '100vh',
            backgroundColor: theme.palette.background.default,
          }}
        >
          <Toolbar /> {/* Spacer for fixed AppBar */}
          <ErrorBoundary>
            {children}
          </ErrorBoundary>
        </Box>
        
        {/* Notification Manager */}
        <NotificationManager />
      </Box>
    </ErrorBoundary>
  );
};

export default Layout;