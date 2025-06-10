import React from 'react';
import {
  Box,
  CircularProgress,
  Typography,
  Backdrop,
  Stack,
} from '@mui/material';

interface LoadingSpinnerProps {
  size?: number;
  message?: string;
  fullscreen?: boolean;
  color?: 'primary' | 'secondary' | 'inherit';
}

const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 40,
  message,
  fullscreen = false,
  color = 'primary',
}) => {
  const content = (
    <Stack spacing={2} alignItems="center" justifyContent="center">
      <CircularProgress size={size} color={color} />
      {message && (
        <Typography variant="body2" color="text.secondary">
          {message}
        </Typography>
      )}
    </Stack>
  );

  if (fullscreen) {
    return (
      <Backdrop
        sx={{ 
          color: '#fff', 
          zIndex: (theme) => theme.zIndex.drawer + 1,
          backgroundColor: 'rgba(0, 0, 0, 0.7)'
        }}
        open={true}
      >
        {content}
      </Backdrop>
    );
  }

  return (
    <Box
      display="flex"
      alignItems="center"
      justifyContent="center"
      minHeight="200px"
    >
      {content}
    </Box>
  );
};

export default LoadingSpinner;