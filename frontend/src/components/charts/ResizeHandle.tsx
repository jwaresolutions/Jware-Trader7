import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Box, useTheme } from '@mui/material';
import { DragIndicator as DragIcon } from '@mui/icons-material';

interface ResizeHandleProps {
  onResize: (height: number) => void;
  minHeight?: number;
  maxHeight?: number;
  currentHeight: number;
  disabled?: boolean;
}

const ResizeHandle: React.FC<ResizeHandleProps> = ({
  onResize,
  minHeight = 200,
  maxHeight = 1200,
  currentHeight,
  disabled = false,
}) => {
  const theme = useTheme();
  const [isDragging, setIsDragging] = useState(false);
  const [startY, setStartY] = useState(0);
  const [startHeight, setStartHeight] = useState(0);
  const handleRef = useRef<HTMLDivElement>(null);

  // Handle mouse events
  const handleMouseDown = useCallback((event: React.MouseEvent) => {
    if (disabled) return;
    
    event.preventDefault();
    event.stopPropagation();
    
    setIsDragging(true);
    setStartY(event.clientY);
    setStartHeight(currentHeight);
    
    // Change cursor for the entire document
    document.body.style.cursor = 'ns-resize';
    document.body.style.userSelect = 'none';
  }, [disabled, currentHeight]);

  const handleMouseMove = useCallback((event: MouseEvent) => {
    if (!isDragging) return;
    
    event.preventDefault();
    
    const deltaY = event.clientY - startY;
    const newHeight = Math.max(minHeight, Math.min(maxHeight, startHeight + deltaY));
    
    onResize(newHeight);
  }, [isDragging, startY, startHeight, minHeight, maxHeight, onResize]);

  const handleMouseUp = useCallback(() => {
    if (!isDragging) return;
    
    setIsDragging(false);
    
    // Reset cursor
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  }, [isDragging]);

  // Touch events for mobile support
  const handleTouchStart = useCallback((event: React.TouchEvent) => {
    if (disabled) return;
    
    event.preventDefault();
    event.stopPropagation();
    
    const touch = event.touches[0];
    setIsDragging(true);
    setStartY(touch.clientY);
    setStartHeight(currentHeight);
    
    document.body.style.userSelect = 'none';
  }, [disabled, currentHeight]);

  const handleTouchMove = useCallback((event: TouchEvent) => {
    if (!isDragging) return;
    
    event.preventDefault();
    
    const touch = event.touches[0];
    const deltaY = touch.clientY - startY;
    const newHeight = Math.max(minHeight, Math.min(maxHeight, startHeight + deltaY));
    
    onResize(newHeight);
  }, [isDragging, startY, startHeight, minHeight, maxHeight, onResize]);

  const handleTouchEnd = useCallback(() => {
    if (!isDragging) return;
    
    setIsDragging(false);
    document.body.style.userSelect = '';
  }, [isDragging]);

  // Add global event listeners
  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.addEventListener('touchmove', handleTouchMove, { passive: false });
      document.addEventListener('touchend', handleTouchEnd);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('touchmove', handleTouchMove);
      document.removeEventListener('touchend', handleTouchEnd);
    };
  }, [isDragging, handleMouseMove, handleMouseUp, handleTouchMove, handleTouchEnd]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, []);

  if (disabled) return null;

  return (
    <Box
      ref={handleRef}
      onMouseDown={handleMouseDown}
      onTouchStart={handleTouchStart}
      sx={{
        position: 'absolute',
        bottom: 0,
        right: 0,
        width: 20,
        height: 20,
        cursor: 'nw-resize',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: isDragging ? theme.palette.primary.main : theme.palette.action.hover,
        borderTopLeftRadius: theme.shape.borderRadius,
        transition: isDragging ? 'none' : 'all 0.2s ease-in-out',
        opacity: isDragging ? 1 : 0.7,
        zIndex: 10,
        '&:hover': {
          opacity: 1,
          backgroundColor: theme.palette.primary.main,
          transform: 'scale(1.1)',
        },
        '&::before': {
          content: '""',
          position: 'absolute',
          bottom: 0,
          right: 0,
          width: 0,
          height: 0,
          borderStyle: 'solid',
          borderWidth: '0 0 20px 20px',
          borderColor: `transparent transparent ${
            isDragging ? theme.palette.primary.dark : theme.palette.divider
          } transparent`,
          transition: isDragging ? 'none' : 'border-color 0.2s ease-in-out',
        },
      }}
    >
      <DragIcon
        sx={{
          fontSize: 12,
          color: isDragging ? theme.palette.primary.contrastText : theme.palette.text.secondary,
          transform: 'rotate(-45deg)',
          transition: isDragging ? 'none' : 'color 0.2s ease-in-out',
        }}
      />
    </Box>
  );
};

export default ResizeHandle;