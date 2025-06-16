import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Grid,
  Chip,
  Button,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Alert,
  CircularProgress,
  Tabs,
  Tab,
  LinearProgress,
  Tooltip,
  IconButton,
  Accordion,
  AccordionSummary,
  AccordionDetails
} from '@mui/material';
import {
  TrendingUp,
  TrendingDown,
  Search,
  Refresh,
  Timeline,
  Assessment,
  ExpandMore,
  Info,
  Star,
  ThumbUp,
  ThumbDown
} from '@mui/icons-material';

interface AnalystRatingsProps {
  symbol?: string;
  onSymbolChange?: (symbol: string) => void;
}

interface AnalystRating {
  id: string;
  symbol: string;
  analyst_name: string;
  firm_name: string;
  rating: string;
  price_target: number;
  current_price: number;
  upside_potential: number;
  rating_date: string;
  headline: string;
  summary: string;
}

interface ConsensusRating {
  symbol: string;
  consensus_rating: string;
  consensus_score: number;
  strong_buy_count: number;
  buy_count: number;
  hold_count: number;
  sell_count: number;
  strong_sell_count: number;
  total_ratings: number;
  average_price_target: number;
  median_price_target: number;
  high_price_target: number;
  low_price_target: number;
  rating_trend: string;
  last_updated: string;
}

interface RatingTrend {
  symbol: string;
  trend_direction: string;
  trend_strength: number;
  upgrades_count: number;
  downgrades_count: number;
  net_change: number;
  recent_upgrades: AnalystRating[];
  recent_downgrades: AnalystRating[];
}

interface PriceTargetAnalysis {
  symbol: string;
  current_price: number;
  average_price_target: number;
  median_price_target: number;
  upside_to_average: number;
  upside_to_median: number;
  targets_above_current: number;
  targets_below_current: number;
  target_spread: number;
}

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`analyst-tabpanel-${index}`}
      aria-labelledby={`analyst-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 0 }}>{children}</Box>}
    </div>
  );
}

const AnalystRatings: React.FC<AnalystRatingsProps> = ({ symbol = '', onSymbolChange }) => {
  const [activeTab, setActiveTab] = useState(0);
  const [searchSymbol, setSearchSymbol] = useState(symbol);
  const [currentSymbol, setCurrentSymbol] = useState(symbol);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Data states
  const [analystRatings, setAnalystRatings] = useState<AnalystRating[]>([]);
  const [consensusRating, setConsensusRating] = useState<ConsensusRating | null>(null);
  const [ratingTrend, setRatingTrend] = useState<RatingTrend | null>(null);
  const [priceTargetAnalysis, setPriceTargetAnalysis] = useState<PriceTargetAnalysis | null>(null);

  useEffect(() => {
    if (currentSymbol) {
      loadAnalystData();
    }
  }, [currentSymbol]);

  const loadAnalystData = async () => {
    if (!currentSymbol) return;

    setLoading(true);
    setError(null);

    try {
      // Load all analyst data in parallel
      await Promise.all([
        loadAnalystRatings(),
        loadConsensusRating(),
        loadRatingTrend(),
        loadPriceTargetAnalysis()
      ]);
    } catch (err) {
      setError('Failed to load analyst data');
      console.error(err);
      // Load mock data for demo
      loadMockData();
    } finally {
      setLoading(false);
    }
  };

  const loadAnalystRatings = async () => {
    try {
      const response = await fetch(`/api/v1/analyst-data/ratings/${currentSymbol}?days_back=90&limit=20`);
      if (response.ok) {
        const data = await response.json();
        setAnalystRatings(data);
      } else {
        throw new Error('Failed to load ratings');
      }
    } catch (err) {
      // Use mock data
      setAnalystRatings(getMockRatings());
    }
  };

  const loadConsensusRating = async () => {
    try {
      const response = await fetch(`/api/v1/analyst-data/consensus/${currentSymbol}`);
      if (response.ok) {
        const data = await response.json();
        setConsensusRating(data);
      } else {
        throw new Error('Failed to load consensus');
      }
    } catch (err) {
      // Use mock data
      setConsensusRating(getMockConsensus());
    }
  };

  const loadRatingTrend = async () => {
    try {
      const response = await fetch(`/api/v1/analyst-data/trends/${currentSymbol}?days_back=90`);
      if (response.ok) {
        const data = await response.json();
        setRatingTrend(data);
      } else {
        throw new Error('Failed to load trends');
      }
    } catch (err) {
      // Use mock data
      setRatingTrend(getMockTrend());
    }
  };

  const loadPriceTargetAnalysis = async () => {
    try {
      const response = await fetch(`/api/v1/analyst-data/price-targets/${currentSymbol}?current_price=150.25`);
      if (response.ok) {
        const data = await response.json();
        setPriceTargetAnalysis(data);
      } else {
        throw new Error('Failed to load price targets');
      }
    } catch (err) {
      // Use mock data
      setPriceTargetAnalysis(getMockPriceTargets());
    }
  };

  const loadMockData = () => {
    setAnalystRatings(getMockRatings());
    setConsensusRating(getMockConsensus());
    setRatingTrend(getMockTrend());
    setPriceTargetAnalysis(getMockPriceTargets());
  };

  const getMockRatings = (): AnalystRating[] => [
    {
      id: '1',
      symbol: currentSymbol || 'AAPL',
      analyst_name: 'John Smith',
      firm_name: 'Goldman Sachs',
      rating: 'buy',
      price_target: 175.00,
      current_price: 150.25,
      upside_potential: 16.4,
      rating_date: '2024-03-15',
      headline: 'Strong iPhone sales drive upgrade',
      summary: 'We upgrade AAPL to Buy based on strong iPhone 15 sales momentum and improving services revenue.'
    },
    {
      id: '2',
      symbol: currentSymbol || 'AAPL',
      analyst_name: 'Sarah Johnson',
      firm_name: 'Morgan Stanley',
      rating: 'hold',
      price_target: 160.00,
      current_price: 150.25,
      upside_potential: 6.5,
      rating_date: '2024-03-10',
      headline: 'Maintaining Hold on valuation concerns',
      summary: 'While fundamentals remain strong, current valuation appears fairly valued at these levels.'
    },
    {
      id: '3',
      symbol: currentSymbol || 'AAPL',
      analyst_name: 'Michael Chen',
      firm_name: 'J.P. Morgan',
      rating: 'strong_buy',
      price_target: 185.00,
      current_price: 150.25,
      upside_potential: 23.1,
      rating_date: '2024-03-08',
      headline: 'Vision Pro launch drives innovation premium',
      summary: 'Vision Pro represents a new product category with significant long-term revenue potential.'
    }
  ];

  const getMockConsensus = (): ConsensusRating => ({
    symbol: currentSymbol || 'AAPL',
    consensus_rating: 'buy',
    consensus_score: 2.2,
    strong_buy_count: 8,
    buy_count: 12,
    hold_count: 6,
    sell_count: 1,
    strong_sell_count: 0,
    total_ratings: 27,
    average_price_target: 172.50,
    median_price_target: 170.00,
    high_price_target: 200.00,
    low_price_target: 140.00,
    rating_trend: 'improving',
    last_updated: '2024-03-15T10:30:00Z'
  });

  const getMockTrend = (): RatingTrend => ({
    symbol: currentSymbol || 'AAPL',
    trend_direction: 'bullish',
    trend_strength: 0.7,
    upgrades_count: 4,
    downgrades_count: 1,
    net_change: 3,
    recent_upgrades: [],
    recent_downgrades: []
  });

  const getMockPriceTargets = (): PriceTargetAnalysis => ({
    symbol: currentSymbol || 'AAPL',
    current_price: 150.25,
    average_price_target: 172.50,
    median_price_target: 170.00,
    upside_to_average: 14.8,
    upside_to_median: 13.1,
    targets_above_current: 22,
    targets_below_current: 5,
    target_spread: 60.00
  });

  const handleSearch = () => {
    if (searchSymbol.trim()) {
      setCurrentSymbol(searchSymbol.toUpperCase());
      if (onSymbolChange) {
        onSymbolChange(searchSymbol.toUpperCase());
      }
    }
  };

  const getRatingColor = (rating: string) => {
    switch (rating.toLowerCase()) {
      case 'strong_buy': return 'success';
      case 'buy': return 'info';
      case 'hold': return 'warning';
      case 'sell': return 'error';
      case 'strong_sell': return 'error';
      default: return 'default';
    }
  };

  const getRatingIcon = (rating: string) => {
    switch (rating.toLowerCase()) {
      case 'strong_buy': 
      case 'buy': 
        return <ThumbUp sx={{ fontSize: 16 }} />;
      case 'hold': 
        return <Timeline sx={{ fontSize: 16 }} />;
      case 'sell': 
      case 'strong_sell': 
        return <ThumbDown sx={{ fontSize: 16 }} />;
      default: 
        return null;
    }
  };

  const formatRating = (rating: string) => {
    return rating.split('_').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(value);
  };

  const formatPercent = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(value / 100);
  };

  const renderConsensusOverview = () => {
    if (!consensusRating) return null;

    const totalRatings = consensusRating.total_ratings;
    const ratingPercentages = {
      strong_buy: (consensusRating.strong_buy_count / totalRatings) * 100,
      buy: (consensusRating.buy_count / totalRatings) * 100,
      hold: (consensusRating.hold_count / totalRatings) * 100,
      sell: (consensusRating.sell_count / totalRatings) * 100,
      strong_sell: (consensusRating.strong_sell_count / totalRatings) * 100
    };

    return (
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Consensus Rating for {consensusRating.symbol}
          </Typography>
          
          <Grid container spacing={3}>
            <Grid item xs={12} md={4}>
              <Box sx={{ textAlign: 'center' }}>
                <Chip
                  label={formatRating(consensusRating.consensus_rating)}
                  color={getRatingColor(consensusRating.consensus_rating) as any}
                  size="medium"
                  icon={getRatingIcon(consensusRating.consensus_rating) || undefined}
                  sx={{ fontSize: '1.1rem', py: 2, px: 1 }}
                />
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  Consensus Score: {consensusRating.consensus_score.toFixed(2)}/5.0
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Based on {totalRatings} ratings
                </Typography>
              </Box>
            </Grid>

            <Grid item xs={12} md={4}>
              <Typography variant="subtitle2" gutterBottom>
                Rating Distribution
              </Typography>
              <Box sx={{ mb: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="body2">Strong Buy ({consensusRating.strong_buy_count})</Typography>
                  <Typography variant="body2">{ratingPercentages.strong_buy.toFixed(0)}%</Typography>
                </Box>
                <LinearProgress variant="determinate" value={ratingPercentages.strong_buy} color="success" />
              </Box>
              <Box sx={{ mb: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="body2">Buy ({consensusRating.buy_count})</Typography>
                  <Typography variant="body2">{ratingPercentages.buy.toFixed(0)}%</Typography>
                </Box>
                <LinearProgress variant="determinate" value={ratingPercentages.buy} color="info" />
              </Box>
              <Box sx={{ mb: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="body2">Hold ({consensusRating.hold_count})</Typography>
                  <Typography variant="body2">{ratingPercentages.hold.toFixed(0)}%</Typography>
                </Box>
                <LinearProgress variant="determinate" value={ratingPercentages.hold} color="warning" />
              </Box>
              <Box sx={{ mb: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="body2">Sell ({consensusRating.sell_count})</Typography>
                  <Typography variant="body2">{ratingPercentages.sell.toFixed(0)}%</Typography>
                </Box>
                <LinearProgress variant="determinate" value={ratingPercentages.sell} color="error" />
              </Box>
            </Grid>

            <Grid item xs={12} md={4}>
              <Typography variant="subtitle2" gutterBottom>
                Price Targets
              </Typography>
              <Box>
                <Typography variant="body2">
                  Average: <strong>{formatCurrency(consensusRating.average_price_target)}</strong>
                </Typography>
                <Typography variant="body2">
                  Median: <strong>{formatCurrency(consensusRating.median_price_target)}</strong>
                </Typography>
                <Typography variant="body2">
                  High: <strong>{formatCurrency(consensusRating.high_price_target)}</strong>
                </Typography>
                <Typography variant="body2">
                  Low: <strong>{formatCurrency(consensusRating.low_price_target)}</strong>
                </Typography>
                <Typography variant="body2" sx={{ mt: 1 }}>
                  Trend: <Chip 
                    label={consensusRating.rating_trend} 
                    size="small" 
                    color={consensusRating.rating_trend === 'improving' ? 'success' : 
                           consensusRating.rating_trend === 'deteriorating' ? 'error' : 'default'}
                  />
                </Typography>
              </Box>
            </Grid>
          </Grid>
        </CardContent>
      </Card>
    );
  };

  const renderAnalystRatings = () => {
    if (analystRatings.length === 0) {
      return (
        <Alert severity="info">
          No analyst ratings found for {currentSymbol}
        </Alert>
      );
    }

    return (
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Analyst</TableCell>
              <TableCell>Firm</TableCell>
              <TableCell>Rating</TableCell>
              <TableCell align="right">Price Target</TableCell>
              <TableCell align="right">Upside</TableCell>
              <TableCell>Date</TableCell>
              <TableCell>Headline</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {analystRatings.map((rating) => (
              <TableRow key={rating.id} hover>
                <TableCell>
                  <Typography variant="body2" fontWeight="medium">
                    {rating.analyst_name}
                  </Typography>
                </TableCell>
                
                <TableCell>
                  <Typography variant="body2">
                    {rating.firm_name}
                  </Typography>
                </TableCell>
                
                <TableCell>
                  <Chip
                    label={formatRating(rating.rating)}
                    color={getRatingColor(rating.rating) as any}
                    size="small"
                    icon={getRatingIcon(rating.rating) || undefined}
                  />
                </TableCell>
                
                <TableCell align="right">
                  <Typography variant="body2" fontWeight="medium">
                    {formatCurrency(rating.price_target)}
                  </Typography>
                </TableCell>
                
                <TableCell align="right">
                  <Typography
                    variant="body2"
                    color={rating.upside_potential >= 0 ? 'success.main' : 'error.main'}
                    fontWeight="medium"
                  >
                    {rating.upside_potential >= 0 ? '+' : ''}{rating.upside_potential.toFixed(1)}%
                  </Typography>
                </TableCell>
                
                <TableCell>
                  <Typography variant="body2">
                    {new Date(rating.rating_date).toLocaleDateString()}
                  </Typography>
                </TableCell>
                
                <TableCell>
                  <Tooltip title={rating.summary} arrow>
                    <Typography 
                      variant="body2" 
                      sx={{ 
                        maxWidth: 200, 
                        overflow: 'hidden', 
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        cursor: 'help'
                      }}
                    >
                      {rating.headline}
                    </Typography>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );
  };

  const renderTrendAnalysis = () => {
    if (!ratingTrend) return null;

    return (
      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Rating Trend Analysis
              </Typography>
              
              <Box sx={{ mb: 2 }}>
                <Chip
                  label={`${ratingTrend.trend_direction.toUpperCase()} TREND`}
                  color={ratingTrend.trend_direction === 'bullish' ? 'success' : 
                         ratingTrend.trend_direction === 'bearish' ? 'error' : 'default'}
                  icon={ratingTrend.trend_direction === 'bullish' ? <TrendingUp /> : 
                        ratingTrend.trend_direction === 'bearish' ? <TrendingDown /> : <Timeline />}
                />
              </Box>

              <Box sx={{ mb: 2 }}>
                <Typography variant="body2" gutterBottom>
                  Trend Strength: {(ratingTrend.trend_strength * 100).toFixed(0)}%
                </Typography>
                <LinearProgress 
                  variant="determinate" 
                  value={ratingTrend.trend_strength * 100}
                  color={ratingTrend.trend_direction === 'bullish' ? 'success' : 'error'}
                />
              </Box>

              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <Typography variant="body2" color="success.main">
                    Upgrades: {ratingTrend.upgrades_count}
                  </Typography>
                </Grid>
                <Grid item xs={6}>
                  <Typography variant="body2" color="error.main">
                    Downgrades: {ratingTrend.downgrades_count}
                  </Typography>
                </Grid>
                <Grid item xs={12}>
                  <Typography variant="body2" fontWeight="medium">
                    Net Change: {ratingTrend.net_change >= 0 ? '+' : ''}{ratingTrend.net_change}
                  </Typography>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          {priceTargetAnalysis && (
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Price Target Analysis
                </Typography>
                
                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2">
                    Current Price: <strong>{formatCurrency(priceTargetAnalysis.current_price)}</strong>
                  </Typography>
                  <Typography variant="body2">
                    Average Target: <strong>{formatCurrency(priceTargetAnalysis.average_price_target)}</strong>
                  </Typography>
                  <Typography variant="body2">
                    Median Target: <strong>{formatCurrency(priceTargetAnalysis.median_price_target)}</strong>
                  </Typography>
                </Box>

                <Box sx={{ mb: 2 }}>
                  <Typography variant="body2" color="success.main">
                    Upside to Average: {formatPercent(priceTargetAnalysis.upside_to_average)}
                  </Typography>
                  <Typography variant="body2" color="info.main">
                    Upside to Median: {formatPercent(priceTargetAnalysis.upside_to_median)}
                  </Typography>
                </Box>

                <Box>
                  <Typography variant="body2">
                    Targets Above Current: {priceTargetAnalysis.targets_above_current}
                  </Typography>
                  <Typography variant="body2">
                    Targets Below Current: {priceTargetAnalysis.targets_below_current}
                  </Typography>
                  <Typography variant="body2">
                    Target Spread: {formatCurrency(priceTargetAnalysis.target_spread)}
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          )}
        </Grid>
      </Grid>
    );
  };

  return (
    <Box>
      {/* Search Section */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={6} md={4}>
              <TextField
                fullWidth
                label="Symbol"
                value={searchSymbol}
                onChange={(e) => setSearchSymbol(e.target.value.toUpperCase())}
                onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="Enter symbol (e.g., AAPL)"
              />
            </Grid>
            <Grid item xs={12} sm={6} md={2}>
              <Button
                fullWidth
                variant="contained"
                onClick={handleSearch}
                disabled={loading}
                startIcon={<Search />}
              >
                Search
              </Button>
            </Grid>
            <Grid item xs={12} sm={6} md={2}>
              <Button
                fullWidth
                variant="outlined"
                onClick={loadAnalystData}
                disabled={loading || !currentSymbol}
                startIcon={<Refresh />}
              >
                Refresh
              </Button>
            </Grid>
            <Grid item xs={12} md={4}>
              {currentSymbol && (
                <Typography variant="h6" sx={{ textAlign: { xs: 'left', md: 'right' } }}>
                  Analyst Coverage: {currentSymbol}
                </Typography>
              )}
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {loading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', my: 4 }}>
          <CircularProgress />
        </Box>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {currentSymbol && !loading && (
        <Box>
          {/* Consensus Overview */}
          {renderConsensusOverview()}

          {/* Tabbed Content */}
          <Card>
            <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
              <Tabs value={activeTab} onChange={(e, newValue) => setActiveTab(newValue)}>
                <Tab label="Individual Ratings" icon={<Assessment />} />
                <Tab label="Trend Analysis" icon={<Timeline />} />
              </Tabs>
            </Box>

            <TabPanel value={activeTab} index={0}>
              <Box sx={{ p: 3 }}>
                <Typography variant="h6" gutterBottom>
                  Individual Analyst Ratings
                </Typography>
                {renderAnalystRatings()}
              </Box>
            </TabPanel>

            <TabPanel value={activeTab} index={1}>
              <Box sx={{ p: 3 }}>
                <Typography variant="h6" gutterBottom>
                  Rating Trends & Price Targets
                </Typography>
                {renderTrendAnalysis()}
              </Box>
            </TabPanel>
          </Card>
        </Box>
      )}
    </Box>
  );
};

export { AnalystRatings };