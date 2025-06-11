import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Grid,
  Card,
  CardContent,
  CardActions,
  Button,
  Chip,
  Rating,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Avatar,
  IconButton,
  Tooltip,
  Divider,
} from '@mui/material';
import {
  Search as SearchIcon,
  GetApp as GetAppIcon,
  Visibility as VisibilityIcon,
  Star as StarIcon,
  Person as PersonIcon,
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  ShowChart as ShowChartIcon,
  Speed as SpeedIcon,
  Timeline as TimelineIcon,
} from '@mui/icons-material';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store/store';
import {
  createFromTemplate,
  StrategyTemplate,
} from '../../store/slices/strategySlice';

const CATEGORY_COLORS: Record<string, string> = {
  momentum: '#2196F3',
  mean_reversion: '#FF9800',
  breakout: '#4CAF50',
  scalping: '#F44336',
  swing: '#9C27B0',
  custom: '#607D8B',
};

const CATEGORY_ICONS: Record<string, React.ReactElement> = {
  momentum: <TrendingUpIcon />,
  mean_reversion: <TrendingDownIcon />,
  breakout: <ShowChartIcon />,
  scalping: <SpeedIcon />,
  swing: <TimelineIcon />,
  custom: <StarIcon />,
};

interface TemplateLibraryProps {
  open: boolean;
  onClose: () => void;
}

const TemplateLibrary: React.FC<TemplateLibraryProps> = ({ open, onClose }) => {
  const dispatch = useDispatch();
  const state = useSelector((state: RootState) => state.strategy);
  const templates = (state as any).templates || [];

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'rating' | 'downloads' | 'created'>('rating');
  const [previewTemplate, setPreviewTemplate] = useState<StrategyTemplate | null>(null);

  const filteredTemplates = templates
    .filter((template: StrategyTemplate) => {
      const matchesSearch = template.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           template.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           template.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()));
      
      const matchesCategory = selectedCategory === 'all' || template.category === selectedCategory;
      
      return matchesSearch && matchesCategory;
    })
    .sort((a: StrategyTemplate, b: StrategyTemplate) => {
      switch (sortBy) {
        case 'rating':
          return b.rating - a.rating;
        case 'downloads':
          return b.downloads - a.downloads;
        case 'created':
          return new Date(b.created).getTime() - new Date(a.created).getTime();
        default:
          return 0;
      }
    });

  const handleUseTemplate = (template: StrategyTemplate) => {
    const strategyName = `${template.name} - Copy`;
    dispatch(createFromTemplate({ templateId: template.id, name: strategyName }));
    onClose();
  };

  const handlePreview = (template: StrategyTemplate) => {
    setPreviewTemplate(template);
  };

  const categories = Array.from(new Set(templates.map((t: StrategyTemplate) => t.category))) as string[];

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="lg"
        fullWidth
        PaperProps={{ sx: { height: '90vh' } }}
      >
        <DialogTitle>
          <Typography variant="h5" gutterBottom>
            Strategy Template Library
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Browse and use pre-built trading strategies
          </Typography>
        </DialogTitle>

        <DialogContent>
          {/* Filters */}
          <Paper sx={{ p: 2, mb: 3 }}>
            <Grid container spacing={2} alignItems="center">
              <Grid item xs={12} md={4}>
                <TextField
                  fullWidth
                  placeholder="Search templates..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  InputProps={{
                    startAdornment: <SearchIcon sx={{ mr: 1, color: 'text.secondary' }} />,
                  }}
                />
              </Grid>
              
              <Grid item xs={12} md={3}>
                <FormControl fullWidth>
                  <InputLabel>Category</InputLabel>
                  <Select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    label="Category"
                  >
                    <MenuItem value="all">All Categories</MenuItem>
                    {categories.map((category) => (
                      <MenuItem key={category} value={category}>
                        {category.replace('_', ' ').toUpperCase()}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              
              <Grid item xs={12} md={3}>
                <FormControl fullWidth>
                  <InputLabel>Sort By</InputLabel>
                  <Select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'rating' | 'downloads' | 'created')}
                    label="Sort By"
                  >
                    <MenuItem value="rating">Rating</MenuItem>
                    <MenuItem value="downloads">Downloads</MenuItem>
                    <MenuItem value="created">Recently Added</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              
              <Grid item xs={12} md={2}>
                <Typography variant="body2" color="textSecondary">
                  {filteredTemplates.length} templates found
                </Typography>
              </Grid>
            </Grid>
          </Paper>

          {/* Template Grid */}
          <Grid container spacing={2}>
            {filteredTemplates.map((template: StrategyTemplate) => (
              <Grid item xs={12} md={6} lg={4} key={template.id}>
                <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <CardContent sx={{ flex: 1 }}>
                    {/* Header */}
                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                      <Avatar
                        sx={{
                          bgcolor: CATEGORY_COLORS[template.category],
                          width: 40,
                          height: 40,
                          mr: 2
                        }}
                      >
                        {CATEGORY_ICONS[template.category]}
                      </Avatar>
                      <Box sx={{ flex: 1 }}>
                        <Typography variant="h6" noWrap>
                          {template.name}
                        </Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Rating value={template.rating} readOnly size="small" />
                          <Typography variant="caption">
                            ({template.rating.toFixed(1)})
                          </Typography>
                        </Box>
                      </Box>
                    </Box>

                    {/* Description */}
                    <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
                      {template.description}
                    </Typography>

                    {/* Tags */}
                    <Box sx={{ mb: 2 }}>
                      {template.tags.slice(0, 3).map((tag) => (
                        <Chip
                          key={tag}
                          label={tag}
                          size="small"
                          sx={{ mr: 0.5, mb: 0.5 }}
                        />
                      ))}
                      {template.tags.length > 3 && (
                        <Chip
                          label={`+${template.tags.length - 3}`}
                          size="small"
                          variant="outlined"
                          sx={{ mr: 0.5, mb: 0.5 }}
                        />
                      )}
                    </Box>

                    {/* Stats */}
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                      <Typography variant="caption" color="textSecondary">
                        <GetAppIcon sx={{ fontSize: 16, mr: 0.5 }} />
                        {template.downloads} downloads
                      </Typography>
                      <Typography variant="caption" color="textSecondary">
                        <PersonIcon sx={{ fontSize: 16, mr: 0.5 }} />
                        {template.author}
                      </Typography>
                    </Box>
                  </CardContent>

                  <CardActions sx={{ justifyContent: 'space-between', p: 2 }}>
                    <Button
                      size="small"
                      startIcon={<VisibilityIcon />}
                      onClick={() => handlePreview(template)}
                    >
                      Preview
                    </Button>
                    <Button
                      variant="contained"
                      size="small"
                      startIcon={<GetAppIcon />}
                      onClick={() => handleUseTemplate(template)}
                    >
                      Use Template
                    </Button>
                  </CardActions>
                </Card>
              </Grid>
            ))}
          </Grid>

          {filteredTemplates.length === 0 && (
            <Paper sx={{ p: 4, textAlign: 'center' }}>
              <Typography variant="h6" color="textSecondary" gutterBottom>
                No templates found
              </Typography>
              <Typography variant="body2" color="textSecondary">
                Try adjusting your search criteria or browse all categories
              </Typography>
            </Paper>
          )}
        </DialogContent>

        <DialogActions>
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog
        open={!!previewTemplate}
        onClose={() => setPreviewTemplate(null)}
        maxWidth="md"
        fullWidth
      >
        {previewTemplate && (
          <>
            <DialogTitle>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Avatar sx={{ bgcolor: CATEGORY_COLORS[previewTemplate.category] }}>
                  {CATEGORY_ICONS[previewTemplate.category]}
                </Avatar>
                <Box>
                  <Typography variant="h6">{previewTemplate.name}</Typography>
                  <Typography variant="caption" color="textSecondary">
                    by {previewTemplate.author}
                  </Typography>
                </Box>
              </Box>
            </DialogTitle>

            <DialogContent>
              <Typography variant="body1" paragraph>
                {previewTemplate.description}
              </Typography>

              <Divider sx={{ my: 2 }} />

              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <Typography variant="subtitle2">Category</Typography>
                  <Typography variant="body2" color="textSecondary">
                    {previewTemplate.category.replace('_', ' ').toUpperCase()}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="subtitle2">Rating</Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Rating value={previewTemplate.rating} readOnly size="small" />
                    <Typography variant="body2" color="textSecondary">
                      ({previewTemplate.rating.toFixed(1)})
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="subtitle2">Downloads</Typography>
                  <Typography variant="body2" color="textSecondary">
                    {previewTemplate.downloads}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="subtitle2">Created</Typography>
                  <Typography variant="body2" color="textSecondary">
                    {new Date(previewTemplate.created).toLocaleDateString()}
                  </Typography>
                </Grid>
              </Grid>

              <Divider sx={{ my: 2 }} />

              <Typography variant="subtitle2" gutterBottom>
                Tags
              </Typography>
              <Box sx={{ mb: 2 }}>
                {previewTemplate.tags.map((tag) => (
                  <Chip
                    key={tag}
                    label={tag}
                    size="small"
                    sx={{ mr: 0.5, mb: 0.5 }}
                  />
                ))}
              </Box>

              {previewTemplate.config && (
                <>
                  <Typography variant="subtitle2" gutterBottom>
                    Configuration Preview
                  </Typography>
                  <Paper sx={{ p: 2, bgcolor: 'background.default' }}>
                    <Typography variant="body2">
                      • Timeframe: <strong>{previewTemplate.config.timeframe}</strong>
                    </Typography>
                    <Typography variant="body2">
                      • Buy Conditions: <strong>{previewTemplate.config.buyConditions?.length || 0}</strong>
                    </Typography>
                    <Typography variant="body2">
                      • Sell Conditions: <strong>{previewTemplate.config.sellConditions?.length || 0}</strong>
                    </Typography>
                    <Typography variant="body2">
                      • Symbols: <strong>{previewTemplate.config.symbols?.join(', ')}</strong>
                    </Typography>
                  </Paper>
                </>
              )}
            </DialogContent>

            <DialogActions>
              <Button onClick={() => setPreviewTemplate(null)}>
                Close
              </Button>
              <Button
                variant="contained"
                onClick={() => {
                  handleUseTemplate(previewTemplate);
                  setPreviewTemplate(null);
                }}
              >
                Use This Template
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
};

export default TemplateLibrary;